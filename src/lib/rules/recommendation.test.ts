import { describe, expect, it } from "vitest";

import type { Recommendation } from "@/types/domain";

import {
  alignRecommendationWithBand,
  describeCampaignLifecycle,
  evaluateRecommendationDecision,
  explainVehicleFlag,
  getCampaignTypeForDays,
  getRetryBandChange,
  getUpgradeTarget,
  hasPendingFailedActivation,
  retryRequiresBudget,
} from "./recommendation";

describe("explainVehicleFlag", () => {
  it("respects the 59/60, 89/90, and 119/120 threshold boundaries", () => {
    const d59 = explainVehicleFlag({
      daysInStock: 59,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: null,
    });
    expect(d59.flagged).toBe(false);
    expect(d59.ageingCategory).toBe("0-59");

    const d60 = explainVehicleFlag({
      daysInStock: 60,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d60.flagged).toBe(true);
    expect(d60.ageingCategory).toBe("60-89");

    const d89 = explainVehicleFlag({
      daysInStock: 89,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d89.ageingCategory).toBe("60-89");

    const d90 = explainVehicleFlag({
      daysInStock: 90,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d90.ageingCategory).toBe("90-119");

    const d119 = explainVehicleFlag({
      daysInStock: 119,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d119.ageingCategory).toBe("90-119");

    const d120 = explainVehicleFlag({
      daysInStock: 120,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d120.flagged).toBe(true);
    expect(d120.ageingCategory).toBe("120+");
  });

  it("unflags vehicles with an active campaign or sold status", () => {
    expect(
      explainVehicleFlag({
        daysInStock: 95,
        status: "available",
        hasActiveCampaign: true,
        recommendationStatus: "activated",
      }).flagged,
    ).toBe(false);

    expect(
      explainVehicleFlag({
        daysInStock: 95,
        status: "sold",
        hasActiveCampaign: false,
        recommendationStatus: "pending",
      }).flagged,
    ).toBe(false);
  });

  it("highlights first-time intervention overdue for 120+ day vehicles with no previous campaigns", () => {
    const available = explainVehicleFlag({
      daysInStock: 195,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      hasPreviousCampaigns: false,
    });
    expect(available.flagged).toBe(true);
    expect(available.headline).toBe("First-time intervention overdue");
    expect(available.detail).toContain(
      "This vehicle has exceeded the 120-day ageing threshold and has no previous promotional campaign.",
    );

    const reserved = explainVehicleFlag({
      daysInStock: 195,
      status: "reserved",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      hasPreviousCampaigns: false,
    });
    expect(reserved.flagged).toBe(true);
    expect(reserved.headline).toBe("First-time intervention overdue · Reserved");
    expect(reserved.detail).toContain("no previous promotional campaign");
    expect(reserved.detail).toContain("blocked while reserved");
  });
});

describe("describeCampaignLifecycle", () => {
  it("distinguishes all five campaign lifecycle scenarios", () => {
    expect(describeCampaignLifecycle([], "available")).toEqual({
      kind: "never_promoted",
      label: "Never promoted",
    });
    expect(describeCampaignLifecycle([{ status: "active" }], "available")).toEqual({
      kind: "active",
      label: "Previously promoted, currently active",
    });
    expect(describeCampaignLifecycle([{ status: "cancelled" }], "available")).toEqual({
      kind: "cancelled",
      label: "Previously promoted, cancelled",
    });
    expect(describeCampaignLifecycle([{ status: "stopped" }], "sold")).toEqual({
      kind: "stopped_sold",
      label: "Campaign stopped because vehicle was sold",
    });
    expect(describeCampaignLifecycle([{ status: "activation_failed" }], "available")).toEqual({
      kind: "activation_failed",
      label: "Previous activation failed",
    });
  });
});

describe("evaluateRecommendationDecision", () => {
  it("blocks activation when vehicle is reserved or sold", () => {
    const reserved = evaluateRecommendationDecision({
      vehicleStatus: "reserved",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "activate",
      role: "dealer_admin",
    });
    expect(reserved.allowed).toBe(false);
    expect(reserved.errorStatus).toBe(409);

    const sold = evaluateRecommendationDecision({
      vehicleStatus: "sold",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "activate",
      role: "dealer_admin",
    });
    expect(sold.allowed).toBe(false);
    expect(sold.errorStatus).toBe(409);
  });

  it("enforces role permissions and duplicate activation prevention", () => {
    const salesActivate = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "activate",
      role: "sales_manager",
    });
    expect(salesActivate.allowed).toBe(false);
    expect(salesActivate.errorStatus).toBe(403);

    const marketingReject = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "reject",
      role: "marketing_manager",
    });
    expect(marketingReject.allowed).toBe(false);
    expect(marketingReject.errorStatus).toBe(403);

    const duplicate = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: true,
      recommendationStatus: "activated",
      decision: "activate",
      role: "dealer_admin",
    });
    expect(duplicate.allowed).toBe(false);
    expect(duplicate.errorStatus).toBe(409);

    const rejected = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "rejected",
      decision: "activate",
      role: "marketing_manager",
    });
    expect(rejected.allowed).toBe(false);
    expect(rejected.errorStatus).toBe(409);
  });

  it("allows activating a deferred recommendation (deferred = postponed, not declined)", () => {
    const deferred = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "deferred",
      decision: "activate",
      role: "marketing_manager",
    });
    expect(deferred.allowed).toBe(true);
  });

  it("blocks a new activation while a failed activation awaits retry", () => {
    const blocked = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "activate",
      role: "dealer_admin",
      hasFailedActivation: true,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.errorStatus).toBe(409);
    expect(blocked.reason).toMatch(/retry/i);
  });
});

describe("hasPendingFailedActivation", () => {
  it("is true only when the linked campaign is activation_failed", () => {
    const campaigns = [
      { id: "cmp-1", status: "activation_failed" as const },
      { id: "cmp-2", status: "active" as const },
    ];
    expect(hasPendingFailedActivation({ campaignId: "cmp-1" }, campaigns)).toBe(true);
    expect(hasPendingFailedActivation({ campaignId: "cmp-2" }, campaigns)).toBe(false);
    expect(hasPendingFailedActivation({ campaignId: null }, campaigns)).toBe(false);
    expect(hasPendingFailedActivation(null, campaigns)).toBe(false);
  });
});

describe("alignRecommendationWithBand / getCampaignTypeForDays", () => {
  const rec: Recommendation = {
    id: "rec-x",
    vehicleId: "veh-x",
    ageingCategory: "60-89",
    action: "social_media_promotion",
    channel: "Social media",
    dailyCostEur: 50,
    reason: "old",
    status: "pending",
    createdAt: "2026-10-01T10:00:00.000Z",
    decidedAt: null,
    decidedByRole: null,
    decisionNote: null,
    campaignId: null,
  };

  it("moves an undecided recommendation to the current band (89/90 boundary)", () => {
    expect(alignRecommendationWithBand(rec, 89)).toBe(rec);
    const moved = alignRecommendationWithBand(rec, 90);
    expect(moved).toMatchObject({
      ageingCategory: "90-119",
      action: "enhanced_tiktok_promotion",
      channel: "TikTok",
      dailyCostEur: 100,
    });
    expect(alignRecommendationWithBand({ ...rec, status: "deferred" }, 120).dailyCostEur).toBeNull();
  });

  it("leaves activated and rejected recommendations as decided", () => {
    expect(alignRecommendationWithBand({ ...rec, status: "activated" }, 95)).toMatchObject({
      action: "social_media_promotion",
    });
    expect(alignRecommendationWithBand({ ...rec, status: "rejected" }, 95).channel).toBe("Social media");
  });

  it("maps days to a campaign type, none below 60 (59/60 boundary)", () => {
    expect(getCampaignTypeForDays(59)).toBeNull();
    expect(getCampaignTypeForDays(60)).toBe("social_media_promotion");
    expect(getCampaignTypeForDays(119)).toBe("enhanced_tiktok_promotion");
    expect(getCampaignTypeForDays(120)).toBe("escalated_intervention");
  });
});

describe("getUpgradeTarget", () => {
  it("only moves up to the current band (89/90 and 119/120 boundaries)", () => {
    expect(getUpgradeTarget("social_media_promotion", 89)).toBeNull();
    expect(getUpgradeTarget("social_media_promotion", 90)).toBe("enhanced_tiktok_promotion");
    expect(getUpgradeTarget("enhanced_tiktok_promotion", 119)).toBeNull();
    expect(getUpgradeTarget("enhanced_tiktok_promotion", 120)).toBe("escalated_intervention");
    expect(getUpgradeTarget("social_media_promotion", 150)).toBe("escalated_intervention");
    expect(getUpgradeTarget("escalated_intervention", 200)).toBeNull();
  });
});

describe("getRetryBandChange / retryRequiresBudget", () => {
  it("re-bands at 89/90 and 119/120, and keeps a 120+ escalated campaign", () => {
    expect(getRetryBandChange("social_media_promotion", 89)).toBeNull();
    expect(getRetryBandChange("social_media_promotion", 90)).toBe("enhanced_tiktok_promotion");
    expect(retryRequiresBudget("enhanced_tiktok_promotion", 119)).toBe(false);
    expect(retryRequiresBudget("enhanced_tiktok_promotion", 120)).toBe(true);
    expect(retryRequiresBudget("escalated_intervention", 150)).toBe(false);
  });
});

