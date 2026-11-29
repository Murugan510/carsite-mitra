import { describe, expect, it } from "vitest";

import { getDaysInStock } from "@/lib/rules/ageing";

import { createSeed } from "../seed/create-seed";
import { buildDashboardOverview } from "./dashboard";
import { decideRecommendationInDb } from "./vehicle-detail";
import { markVehicleSoldInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

describe("seed data", () => {
  const seed = createSeed(now);

  it("has 150 vehicles distributed unevenly and deterministically across 3 dealerships", () => {
    expect(seed.vehicles).toHaveLength(150);
    expect(seed.vehicles.filter((v) => v.dealershipId === "hsr")).toHaveLength(58);
    expect(seed.vehicles.filter((v) => v.dealershipId === "wfd")).toHaveLength(52);
    expect(seed.vehicles.filter((v) => v.dealershipId === "inr")).toHaveLength(40);
  });

  it("is deterministic for the same date", () => {
    expect(createSeed(now)).toEqual(seed);
  });

  it("gives every vehicle an added_to_stock history record", () => {
    for (const v of seed.vehicles) {
      expect(seed.inventoryHistory.some((h) => h.vehicleId === v.id && h.type === "added_to_stock")).toBe(true);
    }
  });

  it("only seeds campaigns with a stated cost", () => {
    for (const c of seed.campaigns) expect(c.dailyCostEur).not.toBeNull();
  });
});

describe("buildDashboardOverview", () => {
  const db = createSeed(now);
  const overview = buildDashboardOverview(db, now);

  it("counts in-stock vehicles and ageing buckets consistently", () => {
    const bucketTotal = overview.ageing.reduce((sum, b) => sum + b.count, 0);
    expect(overview.totals.inStock).toBe(150);
    expect(bucketTotal).toBe(overview.totals.inStock);
    expect(overview.totals.available + overview.totals.reserved).toBe(overview.totals.inStock);
  });

  it("computes average days in stock across in-stock vehicles", () => {
    const days = db.vehicles.map((v) => getDaysInStock(v.dateAdded, now));
    const expected = Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10;
    expect(overview.totals.averageDaysInStock).toBe(expected);
  });

  it("dealership totals add up to the group totals", () => {
    const sum = (key: "inStock" | "requiringAttention" | "activeCampaigns") =>
      overview.dealerships.reduce((acc, d) => acc + d[key], 0);
    expect(sum("inStock")).toBe(overview.totals.inStock);
    expect(sum("requiringAttention")).toBe(overview.totals.requiringAttention);
    expect(sum("activeCampaigns")).toBe(overview.totals.activeCampaigns);
  });

  it("excludes sold vehicles and vehicles with an active campaign from attention", () => {
    db.vehicles[0].status = "sold";
    const after = buildDashboardOverview(db, now);
    expect(after.totals.inStock).toBe(149);

    const activeIds = new Set(db.campaigns.filter((c) => c.status === "active").map((c) => c.vehicleId));
    for (const item of after.attentionQueue) {
      expect(activeIds.has(item.vehicleId)).toBe(false);
      expect(item.daysInStock).toBeGreaterThanOrEqual(60);
    }
  });

  it("never invents a cost for the 120+ band", () => {
    expect(overview.ageing.find((b) => b.category === "120+")?.dailyCostEur).toBeNull();
  });

  it("stops active campaigns and preserves audit history when a vehicle is sold", () => {
    const freshDb = createSeed(now);
    const activeCampaign = freshDb.campaigns.find((c) => c.status === "active");
    expect(activeCampaign).toBeDefined();

    const targetVehicle = freshDb.vehicles.find((v) => v.id === activeCampaign!.vehicleId)!;
    const prevHistoryCount = freshDb.campaignHistory.filter(
      (h) => h.campaignId === activeCampaign!.id,
    ).length;

    const result = markVehicleSoldInDb(freshDb, targetVehicle.id, now);
    expect(result.vehicle.status).toBe("sold");
    expect(result.stoppedCampaignIds).toEqual([activeCampaign!.id]);

    expect(activeCampaign!.status).toBe("stopped");
    expect(activeCampaign!.endedAt).toBe(now.toISOString());

    const campaignAudit = freshDb.campaignHistory.filter(
      (h) => h.campaignId === activeCampaign!.id,
    );
    expect(campaignAudit).toHaveLength(prevHistoryCount + 1);
    expect(campaignAudit.map((h) => h.type)).toEqual([
      "activation_requested",
      "activated",
      "stopped",
    ]);

    expect(
      freshDb.inventoryHistory.some(
        (h) => h.vehicleId === targetVehicle.id && h.type === "status_changed" && h.to === "sold",
      ),
    ).toBe(true);

    const after = buildDashboardOverview(freshDb, now);
    const dealershipCampaignSum = after.dealerships.reduce((acc, d) => acc + d.activeCampaigns, 0);

    expect(dealershipCampaignSum).toBe(after.totals.activeCampaigns);
    expect(after.activeCampaigns.some((c) => c.vehicleId === targetVehicle.id)).toBe(false);
    expect(after.totals.activeCampaigns).toBe(overview.totals.activeCampaigns - 1);
    expect(after.totals.activeCampaignDailySpendEur).toBe(
      overview.totals.activeCampaignDailySpendEur - (activeCampaign!.dailyCostEur ?? 0),
    );
  });

  it("excludes sold vehicles from failedActivations and keeps in-stock failed activations in attention", () => {
    const freshDb = createSeed(now);
    const failed = freshDb.campaigns.find((c) => c.status === "activation_failed");
    expect(failed).toBeDefined();

    const before = buildDashboardOverview(freshDb, now);
    expect(before.totals.failedActivations).toBeGreaterThan(0);

    const targetVehicle = freshDb.vehicles.find((v) => v.id === failed!.vehicleId)!;
    targetVehicle.status = "sold";

    const after = buildDashboardOverview(freshDb, now);
    expect(after.totals.failedActivations).toBe(before.totals.failedActivations - 1);
  });

  it("does not count rejected or deferred recommendations as failed campaigns", () => {
    const freshDb = createSeed(now);
    const before = buildDashboardOverview(freshDb, now);
    const pendingRec = freshDb.recommendations.find(
      (r) =>
        r.status === "pending" &&
        freshDb.vehicles.find((v) => v.id === r.vehicleId)?.dealershipId === "hsr",
    )!;

    decideRecommendationInDb(
      freshDb,
      {
        vehicleId: pendingRec.vehicleId,
        recommendationId: pendingRec.id,
        decision: "reject",
        role: "sales_manager",
        note: "Not needed",
      },
      now,
    );

    const afterReject = buildDashboardOverview(freshDb, now);
    expect(afterReject.totals.failedActivations).toBe(before.totals.failedActivations);
    expect(afterReject.totals.activeCampaigns).toBe(before.totals.activeCampaigns);
  });
});
