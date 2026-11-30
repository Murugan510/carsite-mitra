import { describe, expect, it } from "vitest";

import { MockApiError } from "@/lib/mock-api";

import { createSeed } from "../seed/create-seed";
import {
  cancelCampaignInDb,
  decideRecommendationInDb,
  getVehicleDetailInDb,
  retryCampaignInDb,
  updateDemoVehicleStatusInDb,
} from "./vehicle-detail";

const now = new Date(2026, 10, 29, 12);

function findPendingVehicle(
  db: ReturnType<typeof createSeed>,
  minDays = 60,
  dealershipId?: string,
) {
  return db.vehicles.find((v) => {
    if (v.status !== "available") return false;
    if (dealershipId && v.dealershipId !== dealershipId) return false;
    const rec = db.recommendations.find((r) => r.vehicleId === v.id && r.status === "pending");
    const hasFailed = db.campaigns.some((c) => c.vehicleId === v.id);
    if (!rec || hasFailed) return false;
    const detail = getVehicleDetailInDb(db, v.id, now);
    return detail.daysInStock >= minDays;
  })!;
}

describe("vehicle-detail mock API", () => {
  it("throws 404 for unknown vehicle", () => {
    const db = createSeed(now);
    expect(() => getVehicleDetailInDb(db, "veh-missing", now)).toThrow(MockApiError);
  });

  it("activates a pending recommendation, appends history, and prevents duplicate activation", () => {
    const db = createSeed(now);
    const vehicle = findPendingVehicle(db);
    const before = getVehicleDetailInDb(db, vehicle.id, now);
    expect(before.recommendation?.status).toBe("pending");

    const after = decideRecommendationInDb(
      db,
      {
        vehicleId: vehicle.id,
        recommendationId: before.recommendation!.id,
        decision: "activate",
        role: "marketing_manager",
        idempotencyKey: "key-1",
      },
      now,
    );

    expect(after.recommendation?.status).toBe("activated");
    expect(after.campaigns).toHaveLength(1);
    expect(after.campaigns[0].status).toBe("active");
    expect(after.campaignHistory.map((h) => h.type)).toContain("activated");

    // Same idempotency key returns cleanly without duplicating
    const idempotent = decideRecommendationInDb(
      db,
      {
        vehicleId: vehicle.id,
        recommendationId: before.recommendation!.id,
        decision: "activate",
        role: "marketing_manager",
        idempotencyKey: "key-1",
      },
      now,
    );
    expect(idempotent.campaigns).toHaveLength(1);

    // Different key is rejected with 409 duplicate conflict
    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: vehicle.id,
          recommendationId: before.recommendation!.id,
          decision: "activate",
          role: "marketing_manager",
          idempotencyKey: "key-2",
        },
        now,
      ),
    ).toThrow(/already running|already/i);
  });

  it("never invents a cost for 120+ day interventions", () => {
    const db = createSeed(now);
    const vehicle120 = findPendingVehicle(db, 120);
    const detail = getVehicleDetailInDb(db, vehicle120.id, now);
    expect(detail.rule.category).toBe("120+");
    expect(detail.rule.dailyCostEur).toBeNull();
    expect(detail.recommendation?.dailyCostEur).toBeNull();
  });

  it("handles reject and defer decisions with notes", () => {
    const db = createSeed(now);
    const vehicle = findPendingVehicle(db, 60, "hsr");
    const recId = getVehicleDetailInDb(db, vehicle.id, now).recommendation!.id;

    const deferred = decideRecommendationInDb(
      db,
      {
        vehicleId: vehicle.id,
        recommendationId: recId,
        decision: "defer",
        role: "sales_manager",
        note: "Waiting for showroom photos",
      },
      now,
    );
    expect(deferred.recommendation?.status).toBe("deferred");
    expect(deferred.recommendation?.decisionNote).toBe("Waiting for showroom photos");
    expect(deferred.campaigns).toHaveLength(0);
    expect(deferred.flagExplanation.detail).toMatch(/can still be activated/i);

    const rejected = decideRecommendationInDb(
      db,
      {
        vehicleId: vehicle.id,
        recommendationId: recId,
        decision: "reject",
        role: "dealer_admin",
        note: "Price reduction planned instead",
      },
      now,
    );
    expect(rejected.recommendation?.status).toBe("rejected");
  });

  it("enforces permissions (403) and reserved/sold conflicts (409)", () => {
    const db = createSeed(now);
    const vehicle = findPendingVehicle(db, 60, "hsr");
    const recId = getVehicleDetailInDb(db, vehicle.id, now).recommendation!.id;

    // Sales Manager cannot activate
    expect(() =>
      decideRecommendationInDb(
        db,
        { vehicleId: vehicle.id, recommendationId: recId, decision: "activate", role: "sales_manager" },
        now,
      ),
    ).toThrow(/permission/i);

    // Reserve -> activation blocked with 409
    updateDemoVehicleStatusInDb(
      db,
      { vehicleId: vehicle.id, status: "reserved", role: "dealer_admin" },
      now,
    );
    expect(() =>
      decideRecommendationInDb(
        db,
        { vehicleId: vehicle.id, recommendationId: recId, decision: "activate", role: "dealer_admin" },
        now,
      ),
    ).toThrow(/reserved/i);

    // Back to available, activate, then mark sold -> campaign stopped
    updateDemoVehicleStatusInDb(
      db,
      { vehicleId: vehicle.id, status: "available", role: "dealer_admin" },
      now,
    );
    decideRecommendationInDb(
      db,
      { vehicleId: vehicle.id, recommendationId: recId, decision: "activate", role: "dealer_admin" },
      now,
    );
    const soldDetail = updateDemoVehicleStatusInDb(
      db,
      { vehicleId: vehicle.id, status: "sold", role: "dealer_admin" },
      now,
    );
    expect(soldDetail.vehicle.status).toBe("sold");
    expect(soldDetail.campaigns[0].status).toBe("stopped");
    expect(soldDetail.campaignHistory.some((h) => h.type === "stopped")).toBe(true);
  });

  it("persists simulated activation failure (503) and supports retry and cancel", () => {
    const db = createSeed(now);
    const vehicle = findPendingVehicle(db);
    const recId = getVehicleDetailInDb(db, vehicle.id, now).recommendation!.id;

    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: vehicle.id,
          recommendationId: recId,
          decision: "activate",
          role: "marketing_manager",
          simulateFailure: true,
        },
        now,
      ),
    ).toThrow(/failed/i);

    const afterFail = getVehicleDetailInDb(db, vehicle.id, now);
    expect(afterFail.campaigns[0].status).toBe("activation_failed");

    // A fresh activation must not create a duplicate campaign while the failure awaits retry.
    expect(() =>
      decideRecommendationInDb(
        db,
        { vehicleId: vehicle.id, recommendationId: recId, decision: "activate", role: "marketing_manager" },
        now,
      ),
    ).toThrow(/retry/i);
    expect(getVehicleDetailInDb(db, vehicle.id, now).campaigns).toHaveLength(1);

    const afterRetry = retryCampaignInDb(
      db,
      { campaignId: afterFail.campaigns[0].id, role: "marketing_manager" },
      now,
    );
    expect(afterRetry.campaigns[0].status).toBe("active");
    expect(afterRetry.recommendation?.status).toBe("activated");

    const afterCancel = cancelCampaignInDb(
      db,
      { campaignId: afterRetry.campaigns[0].id, role: "marketing_manager" },
      now,
    );
    expect(afterCancel.campaigns[0].status).toBe("cancelled");
    expect(afterCancel.recommendation?.status).toBe("pending");
    // The old decision is cleared so it isn't shown as the current one.
    expect(afterCancel.recommendation).toMatchObject({
      decidedAt: null,
      decidedByRole: null,
      decisionNote: null,
    });
    expect(afterCancel.flagExplanation.flagged).toBe(true);
  });
});

describe("120+ escalated promotion: daily budget set at activation", () => {
  const activate = (
    db: ReturnType<typeof createSeed>,
    vehicleId: string,
    extra: { dailyBudgetEur?: number; simulateFailure?: boolean } = {},
  ) => {
    const rec = db.recommendations.find((r) => r.vehicleId === vehicleId)!;
    return decideRecommendationInDb(
      db,
      { vehicleId, recommendationId: rec.id, decision: "activate", role: "marketing_manager", ...extra },
      now,
    );
  };

  it("rejects activation without a valid whole-euro budget (400) and creates no campaign", () => {
    const db = createSeed(now);
    const v = findPendingVehicle(db, 120);
    for (const dailyBudgetEur of [undefined, 0, -5, 12.5]) {
      let caught: unknown;
      try {
        activate(db, v.id, { dailyBudgetEur });
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(MockApiError);
      expect((caught as MockApiError).status).toBe(400);
    }
    expect(db.campaigns.some((c) => c.vehicleId === v.id)).toBe(false);
  });

  it("stores the entered budget on the campaign and history, and keeps it through retry", () => {
    const db = createSeed(now);
    const v = findPendingVehicle(db, 120);
    expect(() => activate(db, v.id, { dailyBudgetEur: 150, simulateFailure: true })).toThrow(
      MockApiError,
    );
    const failed = db.campaigns.find((c) => c.vehicleId === v.id)!;
    expect(failed.dailyCostEur).toBe(150);
    expect(
      db.campaignHistory.find((h) => h.campaignId === failed.id && h.type === "activation_requested")
        ?.note,
    ).toMatch(/€150\/day \(entered budget\)/);

    const retried = retryCampaignInDb(db, { campaignId: failed.id, role: "marketing_manager" }, now);
    expect(retried.campaigns[0].status).toBe("active");
    expect(retried.campaigns[0].dailyCostEur).toBe(150);
  });

  it("uses the brief rate by default and an entered budget as an override", () => {
    const db = createSeed(now);
    const v = db.vehicles.find((x) => {
      if (x.status !== "available") return false;
      const rec = db.recommendations.find((r) => r.vehicleId === x.id && r.status === "pending");
      if (!rec || db.campaigns.some((c) => c.vehicleId === x.id)) return false;
      const d = getVehicleDetailInDb(db, x.id, now).daysInStock;
      return d >= 60 && d < 90;
    })!;
    const detail = activate(db, v.id, { dailyBudgetEur: 80 });
    expect(detail.campaigns[0].dailyCostEur).toBe(80);
    expect(
      db.campaignHistory.find(
        (h) => h.campaignId === detail.campaigns[0].id && h.type === "activation_requested",
      )?.note,
    ).toMatch(/custom budget; brief rate €50\/day/);

    const db2 = createSeed(now);
    expect(activate(db2, v.id).campaigns[0].dailyCostEur).toBe(50);
  });
});

describe("campaign type and cost always come from the current band", () => {
  it("activates a TikTok campaign at €100/day even if the stored recommendation is from 60–89", () => {
    const db = createSeed(now);
    const v = db.vehicles.find((x) => {
      if (x.status !== "available" || db.campaigns.some((c) => c.vehicleId === x.id)) return false;
      const rec = db.recommendations.find((r) => r.vehicleId === x.id && r.status === "pending");
      const d = getVehicleDetailInDb(db, x.id, now).daysInStock;
      return Boolean(rec) && d >= 90 && d < 120;
    })!;
    const rec = db.recommendations.find((r) => r.vehicleId === v.id)!;
    // Simulate a recommendation created while the vehicle was still in the 60–89 band.
    Object.assign(rec, {
      ageingCategory: "60-89",
      action: "social_media_promotion",
      channel: "Social media",
      dailyCostEur: 50,
    });

    const before = getVehicleDetailInDb(db, v.id, now);
    expect(before.recommendation).toMatchObject({ channel: "TikTok", dailyCostEur: 100 });

    const after = decideRecommendationInDb(
      db,
      { vehicleId: v.id, recommendationId: rec.id, decision: "activate", role: "marketing_manager" },
      now,
    );
    expect(after.campaigns[0]).toMatchObject({ type: "enhanced_tiktok_promotion", dailyCostEur: 100 });
    expect(rec).toMatchObject({ ageingCategory: "90-119", action: "enhanced_tiktok_promotion" });
  });
});

describe("failed activations after a later decision or sale", () => {
  function failActivation(db: ReturnType<typeof createSeed>) {
    const vehicle = findPendingVehicle(db);
    const recId = getVehicleDetailInDb(db, vehicle.id, now).recommendation!.id;
    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: vehicle.id,
          recommendationId: recId,
          decision: "activate",
          role: "marketing_manager",
          simulateFailure: true,
        },
        now,
      ),
    ).toThrow();
    const campaignId = getVehicleDetailInDb(db, vehicle.id, now).campaigns[0].id;
    return { vehicle, recId, campaignId };
  }

  it("a rejected recommendation can't be revived by Retry, nor reopened by Defer", () => {
    const db = createSeed(now);
    const { vehicle, recId, campaignId } = failActivation(db);
    decideRecommendationInDb(
      db,
      { vehicleId: vehicle.id, recommendationId: recId, decision: "reject", role: "dealer_admin" },
      now,
    );
    expect(() =>
      retryCampaignInDb(db, { campaignId, role: "marketing_manager" }, now),
    ).toThrow(/rejected/i);
    expect(() =>
      decideRecommendationInDb(
        db,
        { vehicleId: vehicle.id, recommendationId: recId, decision: "defer", role: "dealer_admin" },
        now,
      ),
    ).toThrow(/already rejected/i);
    expect(db.campaigns.find((c) => c.id === campaignId)?.status).toBe("activation_failed");
  });

  it("selling the vehicle closes its failed activation", () => {
    const db = createSeed(now);
    const { vehicle, campaignId } = failActivation(db);
    updateDemoVehicleStatusInDb(
      db,
      { vehicleId: vehicle.id, status: "sold", role: "dealer_admin" },
      now,
    );
    const campaign = db.campaigns.find((c) => c.id === campaignId)!;
    expect(campaign.status).toBe("cancelled");
    expect(campaign.activatedAt).toBeNull();
    expect(
      db.campaignHistory.filter((h) => h.campaignId === campaignId).at(-1)?.note,
    ).toMatch(/sold before the failed activation/);
  });
});

describe("retry takes the vehicle's current band", () => {
  function failIn(db: ReturnType<typeof createSeed>, minDays: number, maxDays: number) {
    const vehicle = db.vehicles.find((v) => {
      if (v.status !== "available" || db.campaigns.some((c) => c.vehicleId === v.id)) return false;
      const detail = getVehicleDetailInDb(db, v.id, now);
      return (
        detail.recommendation?.status === "pending" &&
        detail.daysInStock >= minDays &&
        detail.daysInStock <= maxDays
      );
    })!;
    const detail = getVehicleDetailInDb(db, vehicle.id, now);
    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: vehicle.id,
          recommendationId: detail.recommendation!.id,
          decision: "activate",
          role: "marketing_manager",
          simulateFailure: true,
        },
        now,
      ),
    ).toThrow();
    const campaignId = getVehicleDetailInDb(db, vehicle.id, now).campaigns[0].id;
    return { campaignId, daysInStock: detail.daysInStock };
  }
  const daysLater = (days: number) => new Date(now.getTime() + days * 86_400_000);

  it("a Social media failure retried at 90+ days starts a €100/day TikTok campaign", () => {
    const db = createSeed(now);
    const { campaignId, daysInStock } = failIn(db, 60, 89);
    const detail = retryCampaignInDb(
      db,
      { campaignId, role: "marketing_manager" },
      daysLater(90 - daysInStock),
    );
    expect(detail.campaigns.find((c) => c.id === campaignId)).toMatchObject({
      status: "active",
      type: "enhanced_tiktok_promotion",
      dailyCostEur: 100,
    });
    expect(detail.recommendation).toMatchObject({ status: "activated", channel: "TikTok" });
  });

  it("a retry that moves into 120+ needs a budget (400 without) and stores it", () => {
    const db = createSeed(now);
    const { campaignId, daysInStock } = failIn(db, 90, 119);
    const later = daysLater(120 - daysInStock);
    expect(() => retryCampaignInDb(db, { campaignId, role: "dealer_admin" }, later)).toThrow(
      /daily budget/i,
    );
    const detail = retryCampaignInDb(
      db,
      { campaignId, role: "dealer_admin", dailyBudgetEur: 130 },
      later,
    );
    expect(detail.campaigns.find((c) => c.id === campaignId)).toMatchObject({
      status: "active",
      type: "escalated_intervention",
      dailyCostEur: 130,
    });
  });
});

