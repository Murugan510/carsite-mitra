import { describe, expect, it } from "vitest";

import { DEFAULT_PROMOTE_CRITERIA } from "@/features/promote/utils/search-params";
import { DEFAULT_SALES_HEALTH_CRITERIA } from "@/features/sales-health/utils/search-params";
import { MockApiError } from "@/lib/mock-api";
import { getDaysInStock } from "@/lib/rules/ageing";
import { assessOlderModelRisk } from "@/lib/rules/older-model";

import { createSeed } from "../seed/create-seed";
import { queryPromoteInDb } from "./promote";
import { querySalesHealthInDb } from "./sales-health";
import {
  cancelCampaignInDb,
  decideRecommendationInDb,
  getVehicleDetailInDb,
  retryCampaignInDb,
  updateDemoVehicleStatusInDb,
} from "./vehicle-detail";

const now = new Date(2026, 10, 30, 12);

describe("promote mock API", () => {
  it("allows Dealer Admin and Marketing Manager and denies Sales Manager with 403", () => {
    const db = createSeed(now);

    const adminRes = queryPromoteInDb(
      db,
      { ...DEFAULT_PROMOTE_CRITERIA, role: "dealer_admin", limit: 50 },
      now,
    );
    const mktRes = queryPromoteInDb(
      db,
      { ...DEFAULT_PROMOTE_CRITERIA, role: "marketing_manager", limit: 50 },
      now,
    );

    expect(adminRes.total).toBeGreaterThan(0);
    expect(mktRes.total).toBe(adminRes.total);
    expect(mktRes.facets.dealerships).toHaveLength(3);

    expect(() =>
      queryPromoteInDb(db, { ...DEFAULT_PROMOTE_CRITERIA, role: "sales_manager" }, now),
    ).toThrow(MockApiError);
  });

  it("excludes rejected and deferred recommendations as well as reserved and sold vehicles", () => {
    const db = createSeed(now);
    const before = queryPromoteInDb(
      db,
      { ...DEFAULT_PROMOTE_CRITERIA, role: "marketing_manager", limit: 50 },
      now,
    );

    for (const item of before.items) {
      expect(item.vehicleStatus).toBe("available");
    }

    const reserved120 = db.vehicles.find(
      (v) => v.status === "reserved" && getDaysInStock(v.dateAdded, now) >= 120,
    );
    if (reserved120) {
      expect(before.items.some((i) => i.vehicleId === reserved120.id)).toBe(false);
    }

    const target = before.items.find(
      (i) => i.vehicleStatus === "available" && i.recommendationStatus === "pending",
    )!;
    decideRecommendationInDb(
      db,
      {
        vehicleId: target.vehicleId,
        recommendationId: target.recommendationId,
        decision: "reject",
        role: "sales_manager",
        note: "Pricing review first",
      },
      now,
    );

    const afterReject = queryPromoteInDb(
      db,
      { ...DEFAULT_PROMOTE_CRITERIA, role: "marketing_manager", limit: 50 },
      now,
    );
    expect(afterReject.items.some((i) => i.vehicleId === target.vehicleId)).toBe(false);

    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: target.vehicleId,
          recommendationId: target.recommendationId,
          decision: "activate",
          role: "marketing_manager",
        },
        now,
      ),
    ).toThrow(MockApiError);
  });

  it("supports Marketing Manager activation, retry, and cancellation while blocking sales/inventory mutations", () => {
    const db = createSeed(now);
    const res = queryPromoteInDb(
      db,
      { ...DEFAULT_PROMOTE_CRITERIA, role: "marketing_manager", limit: 50 },
      now,
    );
    const target = res.items.find((i) => i.canActivate && i.campaignStatus === null)!;

    const detail = getVehicleDetailInDb(db, target.vehicleId, now, "marketing_manager");
    expect(detail.vehicle.id).toBe(target.vehicleId);

    expect(() =>
      updateDemoVehicleStatusInDb(
        db,
        { vehicleId: target.vehicleId, status: "reserved", role: "marketing_manager" },
        now,
      ),
    ).toThrow(MockApiError);
    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: target.vehicleId,
          recommendationId: target.recommendationId,
          decision: "defer",
          role: "marketing_manager",
        },
        now,
      ),
    ).toThrow(MockApiError);

    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: target.vehicleId,
          recommendationId: target.recommendationId,
          decision: "activate",
          role: "marketing_manager",
          simulateFailure: true,
        },
        now,
      ),
    ).toThrow(MockApiError);

    const failedDetail = getVehicleDetailInDb(db, target.vehicleId, now, "marketing_manager");
    const failedCampaignId = failedDetail.campaigns[0].id;

    const retried = retryCampaignInDb(
      db,
      { campaignId: failedCampaignId, role: "marketing_manager" },
      now,
    );
    expect(retried.campaigns[0].status).toBe("active");

    const cancelled = cancelCampaignInDb(
      db,
      { campaignId: failedCampaignId, role: "marketing_manager" },
      now,
    );
    expect(cancelled.campaigns[0].status).toBe("cancelled");
  });

  it("uses identical recommendation rules as Sales Health and never triggers eligibility from Older Model alone", () => {
    const db = createSeed(now);
    const promoteRes = queryPromoteInDb(
      db,
      { ...DEFAULT_PROMOTE_CRITERIA, role: "dealer_admin", limit: 50 },
      now,
    );
    const sh = querySalesHealthInDb(
      db,
      { ...DEFAULT_SALES_HEALTH_CRITERIA, role: "dealer_admin", limit: 50 },
      now,
    );

    const shByVehicle = new Map(sh.items.map((i) => [i.vehicleId, i]));
    for (const item of promoteRes.items) {
      const shItem = shByVehicle.get(item.vehicleId);
      if (shItem) {
        expect(item.ageingCategory).toBe(shItem.ageingCategory);
        expect(item.recommendedAction).toBe(shItem.recommendedAction);
        expect(item.channel).toBe(shItem.channel);
        expect(item.dailyCostEur).toBe(shItem.dailyCostEur);
      }
    }

    const youngOlderIds = new Set(
      db.vehicles
        .filter(
          (v) =>
            getDaysInStock(v.dateAdded, now) < 60 &&
            assessOlderModelRisk(v.manufacturingYear, now).isOlderModel,
        )
        .map((v) => v.id),
    );
    expect(youngOlderIds.size).toBeGreaterThan(0);
    expect(promoteRes.items.some((i) => youngOlderIds.has(i.vehicleId))).toBe(false);
  });
});
