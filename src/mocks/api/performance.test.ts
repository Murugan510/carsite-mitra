import { describe, expect, it } from "vitest";

import { MockApiError } from "@/lib/mock-api";

import { createSeed } from "../seed/create-seed";
import { buildPerformanceOverview, getCampaignPerformanceDetailInDb } from "./performance";
import { markVehicleSoldInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

describe("performance mock API", () => {
  it("computes initial demo metrics including seeded sold-after-activation campaigns", () => {
    const db = createSeed(now);
    const overview = buildPerformanceOverview(db, now);

    expect(overview.summary.soldAfterActivation).toBe(2);
    expect(overview.summary.completedCampaigns).toBe(4);
    expect(overview.summary.averageDaysToSale).not.toBeNull();
    expect(overview.summary.observedSaleRatePct).toBeGreaterThan(0);
    expect(overview.summary.saleRateDenominator).toBe(
      overview.summary.activeCampaigns + overview.summary.completedCampaigns,
    );

    const dealershipActiveSum = overview.byDealership.reduce((s, d) => s + d.activeCampaigns, 0);
    expect(dealershipActiveSum).toBe(overview.summary.activeCampaigns);

    const escalated = overview.byChannel.find((c) => c.statedDailyCostEur === null);
    expect(escalated).toBeDefined();
  });

  it("updates sold-after-activation, sale rate, and average days to sale when a campaign vehicle is sold", () => {
    const db = createSeed(now);
    const active = db.campaigns.find((c) => c.status === "active")!;
    const soldAt = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    markVehicleSoldInDb(db, active.vehicleId, soldAt);

    const overview = buildPerformanceOverview(db, soldAt);
    expect(overview.summary.soldAfterActivation).toBe(3);
    expect(overview.summary.completedCampaigns).toBe(5);
    expect(overview.summary.observedSaleRatePct).toBeGreaterThan(0);
    expect(overview.summary.averageDaysToSale).not.toBeNull();

    const detail = getCampaignPerformanceDetailInDb(db, active.id, soldAt);
    expect(detail.item.soldAfterActivation).toBe(true);
    expect(detail.item.daysToSale).not.toBeNull();
    expect(detail.history.some((h) => h.type === "stopped")).toBe(true);
  });

  it("returns null sale rate and average days to sale when there are no campaigns", () => {
    const db = createSeed(now);
    db.campaigns = [];
    const overview = buildPerformanceOverview(db, now);

    expect(overview.summary.totalCampaigns).toBe(0);
    expect(overview.summary.observedSaleRatePct).toBeNull();
    expect(overview.summary.averageDaysToSale).toBeNull();
  });

  it("throws 404 for unknown campaign detail", () => {
    const db = createSeed(now);
    expect(() => getCampaignPerformanceDetailInDb(db, "cmp-missing", now)).toThrow(MockApiError);
  });

  it("excludes cancelled, failed, and invalid-timestamp campaigns from averageDaysToSale and daysActive", () => {
    const db = createSeed(now);
    const overview = buildPerformanceOverview(db, now);

    // Seeded two sold-stopped records (12->3 = 9d, 14->5 = 9d) => 9.0 average.
    expect(overview.summary.averageDaysToSale).toBe(9);

    for (const item of overview.campaigns) {
      if (item.status === "activation_failed") {
        expect(item.daysActive).toBeNull();
        expect(item.soldAfterActivation).toBe(false);
        expect(item.daysToSale).toBeNull();
      }
      if (item.status === "cancelled") {
        expect(item.soldAfterActivation).toBe(false);
        expect(item.daysToSale).toBeNull();
      }
    }

    // Corrupting a stopped campaign's endedAt excludes it from averageDaysToSale instead of fabricating 0.
    const stopped = db.campaigns.find((c) => c.status === "stopped")!;
    stopped.endedAt = "invalid-timestamp";
    const afterInvalid = buildPerformanceOverview(db, now);
    expect(afterInvalid.summary.soldAfterActivation).toBe(1);
    expect(afterInvalid.summary.averageDaysToSale).toBe(9);
  });

  it("aggregates funnel metrics with dealership scope and excludes unattributed sales", () => {
    const db = createSeed(now);
    const adminOverview = buildPerformanceOverview(db, now, "dealer_admin");
    const salesOverview = buildPerformanceOverview(db, now, "sales_manager");

    expect(adminOverview.funnel.impressions).toBeGreaterThan(0);
    expect(adminOverview.funnel.clicks).toBeGreaterThan(0);
    expect(adminOverview.funnel.enquiries).toBeGreaterThan(0);
    expect(adminOverview.funnel.attributedSales).toBe(2);

    // Sales Manager is scoped to HSR Layout only (1 attributed sale from veh-151).
    expect(salesOverview.byDealership.map((d) => d.dealershipId)).toEqual(["hsr"]);
    expect(salesOverview.funnel.attributedSales).toBe(1);
    expect(salesOverview.funnel.impressions).toBeLessThan(adminOverview.funnel.impressions);
  });
});
