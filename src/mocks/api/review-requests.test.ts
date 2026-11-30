import { describe, expect, it } from "vitest";

import { DEFAULT_INVENTORY_PARAMS } from "@/features/inventory/utils/search-params";
import { MockApiError } from "@/lib/mock-api";

import { createSeed } from "../seed/create-seed";
import {
  decideRecommendationInDb,
  declineReviewRequestInDb,
  getVehicleDetailInDb,
  requestMarketingReviewInDb,
  retryCampaignInDb,
  updateDemoVehicleStatusInDb,
  withdrawReviewRequestInDb,
} from "./vehicle-detail";
import { queryVehiclesInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

function statusOf(fn: () => unknown): number | undefined {
  try {
    fn();
  } catch (err) {
    if (err instanceof MockApiError) return err.status;
    throw err;
  }
  return undefined;
}

/** An available HSR vehicle, 60–119 days, pending recommendation, no campaign, no request. */
function eligibleHsrVehicle(db: ReturnType<typeof createSeed>, skip: readonly string[] = []) {
  return db.vehicles.find((v) => {
    if (v.status !== "available" || v.dealershipId !== "hsr" || skip.includes(v.id)) return false;
    if (db.campaigns.some((c) => c.vehicleId === v.id)) return false;
    if (db.reviewRequests.some((r) => r.vehicleId === v.id)) return false;
    const d = getVehicleDetailInDb(db, v.id, now);
    return d.recommendation?.status === "pending" && d.daysInStock >= 60 && d.daysInStock < 120;
  })!;
}

const request = (db: ReturnType<typeof createSeed>, vehicleId: string, extra: object = {}) =>
  requestMarketingReviewInDb(
    db,
    {
      vehicleId,
      role: "sales_manager",
      reason: "Two test drives and no offer yet",
      salesContext: "Price cut once",
      urgency: "high",
      ...extra,
    },
    now,
  );

describe("seeded review requests", () => {
  it("has two open HSR requests (one high urgency) and one declined example", () => {
    const db = createSeed(now);
    const open = db.reviewRequests.filter((r) => r.status === "open");
    expect(open).toHaveLength(2);
    expect(open.every((r) => db.vehicles.find((v) => v.id === r.vehicleId)?.dealershipId === "hsr")).toBe(true);
    expect(open.map((r) => r.urgency).sort()).toEqual(["high", "normal"]);
    expect(db.reviewRequests.filter((r) => r.status === "declined")).toHaveLength(1);
  });

  it("sorts requested vehicles first in Ready to promote, high urgency first", () => {
    const db = createSeed(now);
    const items = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, view: "ready", role: "marketing_manager" },
      now,
    ).items;
    expect(items[0].openReviewRequest?.urgency).toBe("high");
    expect(items[1].openReviewRequest?.urgency).toBe("normal");
    expect(items[2].openReviewRequest).toBeNull();
  });
});

describe("Sales → Marketing review lifecycle", () => {
  it("Sales requests; a second open request, Marketing requesting, or a short reason are refused", () => {
    const db = createSeed(now);
    const v = eligibleHsrVehicle(db);
    const detail = request(db, v.id);
    expect(detail.reviewRequests[0]).toMatchObject({
      status: "open",
      urgency: "high",
      requestedByRole: "sales_manager",
      salesContext: "Price cut once",
    });
    expect(statusOf(() => request(db, v.id))).toBe(409);

    const other = eligibleHsrVehicle(db, [v.id]);
    expect(statusOf(() => request(db, other.id, { role: "marketing_manager" }))).toBe(403);
    expect(statusOf(() => request(db, other.id, { reason: "short" }))).toBe(400);
    // Out of scope for the Sales Manager (Whitefield).
    const wfd = db.vehicles.find((x) => x.dealershipId === "wfd")!;
    expect(statusOf(() => request(db, wfd.id))).toBe(403);
  });

  it("activation by Marketing approves the request and links the campaign", () => {
    const db = createSeed(now);
    const v = eligibleHsrVehicle(db);
    const requested = request(db, v.id);
    const detail = decideRecommendationInDb(
      db,
      {
        vehicleId: v.id,
        recommendationId: requested.recommendation!.id,
        decision: "activate",
        role: "marketing_manager",
      },
      now,
    );
    expect(detail.reviewRequests[0]).toMatchObject({
      status: "approved",
      closedByRole: "marketing_manager",
      campaignId: detail.campaigns[0].id,
    });
    expect(db.reviewRequestHistory.filter((h) => h.requestId === detail.reviewRequests[0].id).map((h) => h.type)).toEqual([
      "requested",
      "approved",
    ]);
  });

  it("a failed activation keeps the request open; a successful retry approves it", () => {
    const db = createSeed(now);
    const v = eligibleHsrVehicle(db);
    const requested = request(db, v.id);
    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: v.id,
          recommendationId: requested.recommendation!.id,
          decision: "activate",
          role: "marketing_manager",
          simulateFailure: true,
        },
        now,
      ),
    ).toThrow();
    expect(db.reviewRequests.find((r) => r.vehicleId === v.id)?.status).toBe("open");
    const failed = db.campaigns.find((c) => c.vehicleId === v.id)!;
    retryCampaignInDb(db, { campaignId: failed.id, role: "marketing_manager" }, now);
    expect(db.reviewRequests.find((r) => r.vehicleId === v.id)).toMatchObject({
      status: "approved",
      campaignId: failed.id,
    });
  });

  it("Marketing declines with a reason; the recommendation stays pending and Sales can ask again", () => {
    const db = createSeed(now);
    const v = eligibleHsrVehicle(db);
    const requestId = request(db, v.id).reviewRequests[0].id;
    expect(
      statusOf(() =>
        declineReviewRequestInDb(db, { requestId, role: "marketing_manager", reason: "no" }, now),
      ),
    ).toBe(400);
    expect(
      statusOf(() =>
        declineReviewRequestInDb(db, { requestId, role: "sales_manager", reason: "Budget is full" }, now),
      ),
    ).toBe(403);
    const detail = declineReviewRequestInDb(
      db,
      { requestId, role: "marketing_manager", reason: "Budget is full this week" },
      now,
    );
    expect(detail.reviewRequests[0]).toMatchObject({
      status: "declined",
      closeNote: "Budget is full this week",
    });
    expect(detail.recommendation?.status).toBe("pending");
    expect(request(db, v.id).reviewRequests.filter((r) => r.status === "open")).toHaveLength(1);
  });

  it("withdraw by Sales, rejecting the recommendation, or selling the vehicle closes the request", () => {
    const db = createSeed(now);
    const a = eligibleHsrVehicle(db);
    const aId = request(db, a.id).reviewRequests[0].id;
    expect(
      statusOf(() => withdrawReviewRequestInDb(db, { requestId: aId, role: "marketing_manager" }, now)),
    ).toBe(403);
    withdrawReviewRequestInDb(db, { requestId: aId, role: "sales_manager" }, now);
    expect(db.reviewRequests.find((r) => r.id === aId)?.status).toBe("withdrawn");

    const b = eligibleHsrVehicle(db, [a.id]);
    const bDetail = request(db, b.id);
    decideRecommendationInDb(
      db,
      {
        vehicleId: b.id,
        recommendationId: bDetail.recommendation!.id,
        decision: "reject",
        role: "sales_manager",
      },
      now,
    );
    expect(db.reviewRequests.find((r) => r.vehicleId === b.id)).toMatchObject({
      status: "withdrawn",
      closeNote: expect.stringMatching(/rejected/),
    });

    const c = eligibleHsrVehicle(db, [a.id, b.id]);
    request(db, c.id);
    updateDemoVehicleStatusInDb(db, { vehicleId: c.id, status: "sold", role: "dealer_admin" }, now);
    expect(db.reviewRequests.find((r) => r.vehicleId === c.id)).toMatchObject({
      status: "withdrawn",
      closeNote: "Vehicle sold",
    });
  });
});
