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
    expect(afterCancel.flagExplanation.flagged).toBe(true);
  });
});
