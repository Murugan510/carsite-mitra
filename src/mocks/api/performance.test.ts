import { describe, expect, it } from "vitest";

import { MockApiError } from "@/lib/mock-api";

import { createSeed } from "../seed/create-seed";
import { buildPerformanceOverview, getCampaignPerformanceDetailInDb } from "./performance";
import { markVehicleSoldInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

describe("performance mock API", () => {
  it("computes initial demo metrics with null averageDaysToSale when no vehicles are sold", () => {
    const db = createSeed(now);
    const overview = buildPerformanceOverview(db, now);

    expect(overview.summary.soldAfterActivation).toBe(0);
    expect(overview.summary.averageDaysToSale).toBeNull();
    expect(overview.summary.observedSaleRatePct).toBe(0);
    expect(overview.summary.saleRateDenominator).toBe(overview.summary.activeCampaigns);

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
    expect(overview.summary.soldAfterActivation).toBe(1);
    expect(overview.summary.completedCampaigns).toBe(1);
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
});
