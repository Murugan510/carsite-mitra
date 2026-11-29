import { describe, expect, it } from "vitest";

import { DEFAULT_CAMPAIGN_PARAMS } from "@/features/campaigns/utils/search-params";
import { DEFAULT_INVENTORY_PARAMS } from "@/features/inventory/utils/search-params";
import { DEFAULT_SALES_HEALTH_CRITERIA } from "@/features/sales-health/utils/search-params";
import { MockApiError } from "@/lib/mock-api";
import { vehicleDetailKeys } from "@/lib/query-keys";
import { canAccessRoute } from "@/lib/rules/permissions";

import { createSeed } from "../seed/create-seed";
import { getCampaignDetailInDb, queryCampaignsInDb } from "./campaigns";
import { buildDashboardOverview } from "./dashboard";
import { buildPerformanceOverview, getCampaignPerformanceDetailInDb } from "./performance";
import { querySalesHealthInDb } from "./sales-health";
import {
  cancelCampaignInDb,
  decideRecommendationInDb,
  getVehicleDetailInDb,
  retryCampaignInDb,
  updateDemoVehicleStatusInDb,
} from "./vehicle-detail";
import { queryVehiclesInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

describe("cross-module dealership scope", () => {
  it("restricts Sales Manager to HSR Layout across Dashboard, Inventory, Campaigns, Performance, and Sales Health", () => {
    const db = createSeed(now);

    const dashboard = buildDashboardOverview(db, now, "sales_manager");
    expect(dashboard.totals.inStock).toBe(58);
    expect(dashboard.dealerships.map((d) => d.id)).toEqual(["hsr"]);
    expect(dashboard.attentionQueue.every((a) => a.dealershipName === "HSR Layout")).toBe(true);
    expect(dashboard.activeCampaigns.every((c) => c.dealershipName === "HSR Layout")).toBe(true);

    const inventory = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, role: "sales_manager", limit: 50 },
      now,
    );
    expect(inventory.total).toBe(59);
    expect(inventory.facets.dealerships.map((d) => d.id)).toEqual(["hsr"]);
    expect(inventory.items.every((v) => v.dealershipId === "hsr")).toBe(true);

    const campaigns = queryCampaignsInDb(
      db,
      { ...DEFAULT_CAMPAIGN_PARAMS, role: "sales_manager", limit: 50 },
      now,
    );
    expect(campaigns.facets.dealerships.map((d) => d.id)).toEqual(["hsr"]);
    expect(campaigns.items.every((c) => c.dealershipId === "hsr")).toBe(true);
    expect(campaigns.summary.active).toBe(dashboard.totals.activeCampaigns);

    const performance = buildPerformanceOverview(db, now, "sales_manager");
    expect(performance.byDealership.map((d) => d.dealershipId)).toEqual(["hsr"]);
    expect(performance.campaigns.every((c) => c.dealershipId === "hsr")).toBe(true);
    expect(performance.summary.activeCampaigns).toBe(dashboard.totals.activeCampaigns);

    const salesHealth = querySalesHealthInDb(
      db,
      { role: "sales_manager", ...DEFAULT_SALES_HEALTH_CRITERIA, limit: 50 },
      now,
    );
    expect(salesHealth.facets.dealerships.map((d) => d.id)).toEqual(["hsr"]);
    expect(salesHealth.items.every((i) => i.dealershipId === "hsr")).toBe(true);
  });

  it("throws 403 when Sales Manager queries an unassigned dealership or accesses/mutates out-of-scope records", () => {
    const db = createSeed(now);
    const outOfScopeVehicle = db.vehicles.find((v) => v.dealershipId === "wfd")!;
    const outOfScopeRec = db.recommendations.find(
      (r) =>
        db.vehicles.find((v) => v.id === r.vehicleId)?.dealershipId === "wfd" &&
        r.status === "pending",
    )!;
    const outOfScopeActiveCampaign = db.campaigns.find(
      (c) =>
        c.status === "active" &&
        db.vehicles.find((v) => v.id === c.vehicleId)?.dealershipId !== "hsr",
    )!;
    const outOfScopeFailedTarget = db.vehicles.find(
      (v) =>
        v.dealershipId === "wfd" &&
        v.status === "available" &&
        db.recommendations.some((r) => r.vehicleId === v.id && r.status === "pending") &&
        !db.campaigns.some((c) => c.vehicleId === v.id),
    )!;
    const outOfScopeFailedRec = db.recommendations.find(
      (r) => r.vehicleId === outOfScopeFailedTarget.id,
    )!;
    try {
      decideRecommendationInDb(
        db,
        {
          vehicleId: outOfScopeFailedTarget.id,
          recommendationId: outOfScopeFailedRec.id,
          decision: "activate",
          role: "dealer_admin",
          simulateFailure: true,
        },
        now,
      );
    } catch {
      // Expected 503 to create an out-of-scope activation_failed campaign
    }
    const outOfScopeFailedCampaign = db.campaigns.find(
      (c) => c.vehicleId === outOfScopeFailedTarget.id && c.status === "activation_failed",
    )!;

    expect(() =>
      queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, role: "sales_manager", dealershipId: "wfd" }, now),
    ).toThrow(MockApiError);

    expect(() =>
      queryCampaignsInDb(db, { ...DEFAULT_CAMPAIGN_PARAMS, role: "sales_manager", dealershipId: "inr" }, now),
    ).toThrow(MockApiError);

    expect(() => getVehicleDetailInDb(db, outOfScopeVehicle.id, now, "sales_manager")).toThrow(
      /does not have access/i,
    );
    expect(() => getCampaignDetailInDb(db, outOfScopeActiveCampaign.id, now, "sales_manager")).toThrow(
      /does not have access/i,
    );
    expect(() =>
      getCampaignPerformanceDetailInDb(db, outOfScopeActiveCampaign.id, now, "sales_manager"),
    ).toThrow(/does not have access/i);

    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: outOfScopeRec.vehicleId,
          recommendationId: outOfScopeRec.id,
          decision: "defer",
          role: "sales_manager",
        },
        now,
      ),
    ).toThrow(/does not have access/i);

    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: outOfScopeRec.vehicleId,
          recommendationId: outOfScopeRec.id,
          decision: "activate",
          role: "sales_manager",
        },
        now,
      ),
    ).toThrow(/does not have access/i);

    expect(() =>
      updateDemoVehicleStatusInDb(
        db,
        { vehicleId: outOfScopeVehicle.id, status: "reserved", role: "sales_manager" },
        now,
      ),
    ).toThrow(/does not have access/i);

    expect(() =>
      retryCampaignInDb(db, { campaignId: outOfScopeFailedCampaign.id, role: "sales_manager" }, now),
    ).toThrow(MockApiError);

    expect(() =>
      cancelCampaignInDb(db, { campaignId: outOfScopeActiveCampaign.id, role: "sales_manager" }, now),
    ).toThrow(MockApiError);
  });

  it("preserves group-wide access for Dealer Admin and campaign-scoped permissions for Marketing Manager", () => {
    const db = createSeed(now);

    const adminDash = buildDashboardOverview(db, now, "dealer_admin");
    expect(adminDash.totals.inStock).toBe(150);
    expect(adminDash.dealerships).toHaveLength(3);

    const mktDash = buildDashboardOverview(db, now, "marketing_manager");
    expect(mktDash.totals.inStock).toBe(150);
    expect(mktDash.dealerships).toHaveLength(3);

    const pendingRec = db.recommendations.find((r) => r.status === "pending")!;
    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: pendingRec.vehicleId,
          recommendationId: pendingRec.id,
          decision: "reject",
          role: "marketing_manager",
        },
        now,
      ),
    ).toThrow(/permission/i);

    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: pendingRec.vehicleId,
          recommendationId: pendingRec.id,
          decision: "defer",
          role: "marketing_manager",
        },
        now,
      ),
    ).toThrow(/permission/i);

    expect(() =>
      updateDemoVehicleStatusInDb(
        db,
        { vehicleId: pendingRec.vehicleId, status: "reserved", role: "marketing_manager" },
        now,
      ),
    ).toThrow(/permission/i);
  });

  it("blocks Sales Manager from Whitefield vehicle veh-071, isolates query keys, and restores access for Dealer Admin", () => {
    const db = createSeed(now);

    // 1–2. Dealer Admin accesses Whitefield vehicle veh-071.
    const adminDetail = getVehicleDetailInDb(db, "veh-071", now, "dealer_admin");
    expect(adminDetail.vehicle.id).toBe("veh-071");
    expect(adminDetail.dealership.id).toBe("wfd");

    // 3–6. Sales Manager cannot access veh-071 and query keys are role-isolated.
    expect(canAccessRoute("sales_manager", "/inventory/veh-071")).toBe(true);
    expect(vehicleDetailKeys.detail("veh-071", "dealer_admin")).not.toEqual(
      vehicleDetailKeys.detail("veh-071", "sales_manager"),
    );

    let caught: unknown;
    try {
      getVehicleDetailInDb(db, "veh-071", now, "sales_manager");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(MockApiError);
    expect((caught as MockApiError).status).toBe(403);
    expect((caught as MockApiError).message).toMatch(/Whitefield/);

    // 7. Return to inventory as Sales Manager shows only HSR vehicles.
    const salesInventory = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, role: "sales_manager", limit: 50 },
      now,
    );
    expect(salesInventory.items.every((v) => v.dealershipId === "hsr")).toBe(true);

    // 8. Switching back to Dealer Admin restores access to veh-071.
    const restored = getVehicleDetailInDb(db, "veh-071", now, "dealer_admin");
    expect(restored.vehicle.id).toBe("veh-071");
  });
});
