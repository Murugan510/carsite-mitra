import { describe, expect, it } from "vitest";

import { getDaysInStock, isInStock } from "@/lib/rules/ageing";

import { createSeed } from "../seed/create-seed";
import { buildDashboardOverview } from "./dashboard";
import { decideRecommendationInDb } from "./vehicle-detail";
import { markVehicleSoldInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

describe("seed data", () => {
  const seed = createSeed(now);

  it("has 150 in-stock vehicles distributed unevenly and deterministically across 3 dealerships", () => {
    const inStock = seed.vehicles.filter((v) => isInStock(v.status));
    expect(inStock).toHaveLength(150);
    expect(inStock.filter((v) => v.dealershipId === "hsr")).toHaveLength(58);
    expect(inStock.filter((v) => v.dealershipId === "wfd")).toHaveLength(52);
    expect(inStock.filter((v) => v.dealershipId === "inr")).toHaveLength(40);
    expect(seed.vehicles.filter((v) => v.status === "sold")).toHaveLength(2);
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
    const days = db.vehicles.filter((v) => isInStock(v.status)).map((v) => getDaysInStock(v.dateAdded, now));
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

  it("seeds cancelled and sold-stopped lifecycle examples while preserving 120+ first-time rules", () => {
    const freshDb = createSeed(now);
    const freshOverview = buildDashboardOverview(freshDb, now);

    const cancelled = freshDb.campaigns.filter((c) => c.status === "cancelled");
    expect(cancelled).toHaveLength(2);
    for (const c of cancelled) {
      expect(c.endedAt).not.toBeNull();
      const historyTypes = freshDb.campaignHistory
        .filter((h) => h.campaignId === c.id)
        .map((h) => h.type);
      expect(historyTypes).toEqual(["activation_requested", "activated", "cancelled"]);
      const rec = freshDb.recommendations.find((r) => r.campaignId === c.id);
      expect(rec?.status).toBe("pending");
    }

    const stopped = freshDb.campaigns.filter((c) => c.status === "stopped");
    expect(stopped).toHaveLength(2);
    for (const c of stopped) {
      expect(c.endedAt).not.toBeNull();
      const vehicle = freshDb.vehicles.find((v) => v.id === c.vehicleId)!;
      expect(vehicle.status).toBe("sold");
      expect(
        freshDb.inventoryHistory.some(
          (h) => h.vehicleId === vehicle.id && h.type === "status_changed" && h.to === "sold",
        ),
      ).toBe(true);
      const historyTypes = freshDb.campaignHistory
        .filter((h) => h.campaignId === c.id)
        .map((h) => h.type);
      expect(historyTypes).toEqual(["activation_requested", "activated", "stopped"]);
    }

    // Active daily spend excludes cancelled and stopped campaigns.
    const activeSpend = freshDb.campaigns
      .filter((c) => c.status === "active")
      .reduce((sum, c) => sum + (c.dailyCostEur ?? 0), 0);
    expect(freshOverview.totals.activeCampaignDailySpendEur).toBe(activeSpend);

    // No escalated (120+) campaign is seeded: its budget is entered by the user at activation.
    // The only campaign on a 120+ vehicle is the upgrade-ready example that started in 90–119.
    const aged120Ids = new Set(
      freshDb.vehicles
        .filter((v) => getDaysInStock(v.dateAdded, now) >= 120)
        .map((v) => v.id),
    );
    expect(aged120Ids.size).toBeGreaterThan(0);
    expect(freshDb.campaigns.some((c) => c.type === "escalated_intervention")).toBe(false);
    const on120 = freshDb.campaigns.filter((c) => aged120Ids.has(c.vehicleId));
    expect(on120.map((c) => c.type)).toEqual(["enhanced_tiktok_promotion"]);
  });

  it("keeps 120+ reserved vehicles in stock and ageing metrics while excluding them from attention", () => {
    const freshDb = createSeed(now);
    const reserved120 = freshDb.vehicles.find(
      (v) => v.status === "reserved" && getDaysInStock(v.dateAdded, now) >= 120,
    )!;
    expect(reserved120).toBeDefined();

    const freshOverview = buildDashboardOverview(freshDb, now);
    expect(freshOverview.totals.inStock).toBe(150);
    expect(freshOverview.ageing.find((b) => b.category === "120+")!.count).toBeGreaterThan(0);
    expect(freshOverview.totals.reservedBlockedCount).toBeGreaterThan(0);

    // Reserved vehicles must never appear in attentionQueue or requiringAttention count.
    expect(freshOverview.attentionQueue.every((item) => item.status === "available")).toBe(true);
    expect(freshOverview.attentionQueue.some((item) => item.vehicleId === reserved120.id)).toBe(
      false,
    );

    // Dashboard count equals the number of eligible available 60+ vehicles with no active campaign.
    const activeIds = new Set(
      freshDb.campaigns.filter((c) => c.status === "active").map((c) => c.vehicleId),
    );
    const expectedEligible = freshDb.vehicles.filter(
      (v) =>
        v.status === "available" &&
        getDaysInStock(v.dateAdded, now) >= 60 &&
        !activeIds.has(v.id),
    );
    expect(freshOverview.totals.requiringAttention).toBe(expectedEligible.length);
  });
});
