import { describe, expect, it } from "vitest";

import {
  evaluateDeclineRequest,
  evaluateReviewRequest,
  evaluateWithdrawRequest,
  isValidDeclineReason,
  isValidReviewReason,
} from "./review-request";

const eligible = {
  role: "sales_manager" as const,
  vehicleStatus: "available" as const,
  daysInStock: 75,
  hasActiveCampaign: false,
  hasFailedActivation: false,
  recommendationStatus: "pending" as const,
  hasOpenRequest: false,
};

describe("evaluateReviewRequest", () => {
  it("lets Sales Manager and Dealer Admin request, not Marketing Manager (403)", () => {
    expect(evaluateReviewRequest(eligible)).toEqual({ allowed: true });
    expect(evaluateReviewRequest({ ...eligible, role: "dealer_admin" })).toEqual({ allowed: true });
    expect(evaluateReviewRequest({ ...eligible, role: "marketing_manager" })).toMatchObject({
      allowed: false,
      status: 403,
    });
  });

  it("only when a campaign could follow: 60+ days (59/60), available, nothing running", () => {
    expect(evaluateReviewRequest({ ...eligible, daysInStock: 59 })).toMatchObject({ status: 422 });
    expect(evaluateReviewRequest({ ...eligible, daysInStock: 60 })).toEqual({ allowed: true });
    expect(evaluateReviewRequest({ ...eligible, vehicleStatus: "reserved" })).toMatchObject({ status: 409 });
    expect(evaluateReviewRequest({ ...eligible, vehicleStatus: "sold" })).toMatchObject({ status: 409 });
    expect(evaluateReviewRequest({ ...eligible, hasActiveCampaign: true })).toMatchObject({ status: 409 });
    expect(evaluateReviewRequest({ ...eligible, hasFailedActivation: true })).toMatchObject({ status: 409 });
    expect(evaluateReviewRequest({ ...eligible, recommendationStatus: "rejected" })).toMatchObject({
      status: 409,
    });
    expect(evaluateReviewRequest({ ...eligible, hasOpenRequest: true })).toMatchObject({ status: 409 });
  });

  it("allows a deferred recommendation (postponed, not declined)", () => {
    expect(evaluateReviewRequest({ ...eligible, recommendationStatus: "deferred" })).toEqual({
      allowed: true,
    });
  });
});

describe("decline / withdraw and reasons", () => {
  it("lets the reviewing side decline and the requesting side withdraw, only while open", () => {
    expect(evaluateDeclineRequest({ role: "marketing_manager", requestStatus: "open" })).toEqual({
      allowed: true,
    });
    expect(evaluateDeclineRequest({ role: "sales_manager", requestStatus: "open" })).toMatchObject({
      status: 403,
    });
    expect(evaluateDeclineRequest({ role: "dealer_admin", requestStatus: "declined" })).toMatchObject({
      status: 409,
    });
    expect(evaluateWithdrawRequest({ role: "sales_manager", requestStatus: "open" })).toEqual({
      allowed: true,
    });
    expect(evaluateWithdrawRequest({ role: "marketing_manager", requestStatus: "open" })).toMatchObject({
      status: 403,
    });
  });

  it("needs a review reason of 10+ characters and a decline reason of 5+", () => {
    expect(isValidReviewReason("too short")).toBe(false);
    expect(isValidReviewReason("  Slow interest this month  ")).toBe(true);
    expect(isValidDeclineReason("no")).toBe(false);
    expect(isValidDeclineReason("Budget full")).toBe(true);
  });
});
