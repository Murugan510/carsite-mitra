import { describe, expect, it } from "vitest";

import { DEFAULT_CAMPAIGN_PARAMS } from "@/features/campaigns/utils/search-params";

import { createSeed } from "../seed/create-seed";
import { getCampaignDetailInDb, queryCampaignsInDb } from "./campaigns";
import { buildPerformanceOverview } from "./performance";
import { cancelCampaignInDb, decideRecommendationInDb, retryCampaignInDb } from "./vehicle-detail";

const now = new Date(2026, 10, 29, 12);

describe("campaigns mock API", () => {
  it("computes accurate summary counts and supports dealership, status, channel, and search filters", () => {
    const db = createSeed(now);
    const all = queryCampaignsInDb(db, { ...DEFAULT_CAMPAIGN_PARAMS, limit: 50 }, now);

    expect(all.summary.total).toBe(db.campaigns.length);
    expect(
      all.summary.active +
        all.summary.activationFailed +
        all.summary.cancelled +
        all.summary.stopped,
    ).toBe(all.summary.total);

    const failedOnly = queryCampaignsInDb(
      db,
      { ...DEFAULT_CAMPAIGN_PARAMS, status: "activation_failed" },
      now,
    );
    expect(failedOnly.total).toBe(all.summary.activationFailed);
    expect(failedOnly.items.every((c) => c.status === "activation_failed")).toBe(true);

    const tiktok = queryCampaignsInDb(
      db,
      { ...DEFAULT_CAMPAIGN_PARAMS, channel: "TikTok", limit: 50 },
      now,
    );
    expect(tiktok.items.every((c) => c.channel === "TikTok")).toBe(true);
  });

  it("returns campaign detail with audit history and enforces permissions on retry/cancel", () => {
    const db = createSeed(now);
    const failed = db.campaigns.find((c) => c.status === "activation_failed")!;

    const detail = getCampaignDetailInDb(db, failed.id, now);
    expect(detail.item.id).toBe(failed.id);
    expect(detail.history.length).toBeGreaterThanOrEqual(2);

    // Sales Manager cannot retry
    expect(() =>
      retryCampaignInDb(db, { campaignId: failed.id, role: "sales_manager" }, now),
    ).toThrow(/permission/i);

    // Marketing Manager can retry and then cancel
    retryCampaignInDb(db, { campaignId: failed.id, role: "marketing_manager" }, now);
    expect(getCampaignDetailInDb(db, failed.id, now).item.status).toBe("active");

    const later = new Date(now.getTime() + 60_000);
    cancelCampaignInDb(db, { campaignId: failed.id, role: "marketing_manager" }, later);
    const afterCancel = getCampaignDetailInDb(db, failed.id, later);
    expect(afterCancel.item.status).toBe("cancelled");
    expect(afterCancel.history[0].type).toBe("cancelled");

    // Campaign detail carries its own outcome (Insights shows aggregates only)
    expect(afterCancel.performance.campaignId).toBe(failed.id);
    expect(afterCancel.performance.status).toBe("cancelled");

    // Daily spend only includes active campaigns (cancelled/stopped/failed excluded)
    const afterSummary = queryCampaignsInDb(db, DEFAULT_CAMPAIGN_PARAMS, later).summary;
    const expectedActiveSpend = db.campaigns
      .filter((c) => c.status === "active")
      .reduce((sum, c) => sum + (c.dailyCostEur ?? 0), 0);
    expect(afterSummary.activeDailySpendEur).toBe(expectedActiveSpend);
  });

  it("includes outcome for a sold campaign and a failed activation in the campaign detail", () => {
    const db = createSeed(now);

    const stopped = db.campaigns.find((c) => c.status === "stopped")!;
    const soldDetail = getCampaignDetailInDb(db, stopped.id, now);
    expect(soldDetail.performance.soldAfterActivation).toBe(true);
    expect(soldDetail.performance.daysToSale).not.toBeNull();

    const failed = db.campaigns.find((c) => c.status === "activation_failed")!;
    const failedDetail = getCampaignDetailInDb(db, failed.id, now);
    expect(failedDetail.performance.daysActive).toBeNull();
    expect(failedDetail.performance.funnel.campaignSpendEur).toBe(0);
  });
});

describe("campaign detail access and channel data", () => {
  it("refuses campaign detail to roles without the Campaigns module (403)", () => {
    const db = createSeed(now);
    const hsrCampaign = queryCampaignsInDb(db, { ...DEFAULT_CAMPAIGN_PARAMS, limit: 50 }, now).items.find(
      (c) => c.dealershipId === "hsr",
    )!;
    expect(() => getCampaignDetailInDb(db, hsrCampaign.id, now, "sales_manager")).toThrow(
      expect.objectContaining({ status: 403 }),
    );
    expect(getCampaignDetailInDb(db, hsrCampaign.id, now, "marketing_manager").item.id).toBe(
      hsrCampaign.id,
    );
  });

  it("flags campaigns started in the session as having no channel data instead of inventing reach", () => {
    const db = createSeed(now);
    expect(buildPerformanceOverview(db, now).summary.campaignsWithoutChannelData).toBe(0);
    const rec = db.recommendations.find(
      (r) =>
        r.status === "pending" &&
        r.campaignId === null &&
        r.ageingCategory === "60-89" &&
        db.vehicles.find((v) => v.id === r.vehicleId)?.status === "available",
    )!;
    const detail = decideRecommendationInDb(
      db,
      { vehicleId: rec.vehicleId, recommendationId: rec.id, decision: "activate", role: "marketing_manager" },
      now,
    );
    const campaignId = detail.campaigns[0].id;
    expect(getCampaignDetailInDb(db, campaignId, now).performance.hasChannelData).toBe(false);
    expect(buildPerformanceOverview(db, now).summary.campaignsWithoutChannelData).toBe(1);
  });
});

