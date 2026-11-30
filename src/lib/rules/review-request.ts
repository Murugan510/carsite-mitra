import type {
  MarketingReviewRequest,
  RecommendationStatus,
  ReviewRequestUrgency,
  UserRole,
  VehicleStatus,
} from "@/types/domain";

import { PROMOTION_THRESHOLD_DAYS } from "./ageing";
import {
  canRequestMarketingReview,
  canReviewMarketingRequest,
  getRoleLabel,
} from "./permissions";

/**
 * Sales → Marketing review handoff (demo assumption, decided with the user).
 * Pure rules shared by the mock API (authoritative) and the vehicle page (disabled states).
 */

export const REVIEW_REASON_MIN_LENGTH = 10;
export const DECLINE_REASON_MIN_LENGTH = 5;
export const REVIEW_URGENCIES: readonly ReviewRequestUrgency[] = ["normal", "high"];

export type ReviewCheck = { allowed: true } | { allowed: false; reason: string; status: 403 | 409 | 422 };

/** The vehicle's open request, if any (at most one is open per vehicle). */
export function findOpenReviewRequest(
  requests: readonly MarketingReviewRequest[],
  vehicleId: string,
): MarketingReviewRequest | null {
  return requests.find((r) => r.vehicleId === vehicleId && r.status === "open") ?? null;
}

/**
 * Whether `role` may ask Marketing to review this vehicle now. A request only makes sense
 * when a campaign could follow: in stock and available, 60+ days, no campaign running or
 * awaiting retry, recommendation not rejected, and no request already open.
 */
export function evaluateReviewRequest(input: {
  role: UserRole;
  vehicleStatus: VehicleStatus;
  daysInStock: number;
  hasActiveCampaign: boolean;
  hasFailedActivation: boolean;
  recommendationStatus: RecommendationStatus | null;
  hasOpenRequest: boolean;
}): ReviewCheck {
  if (!canRequestMarketingReview(input.role)) {
    return {
      allowed: false,
      status: 403,
      reason: `${getRoleLabel(input.role)} doesn't request marketing reviews; Marketing decides on activation directly.`,
    };
  }
  if (input.vehicleStatus === "sold") {
    return { allowed: false, status: 409, reason: "The vehicle is sold." };
  }
  if (input.vehicleStatus === "reserved") {
    return {
      allowed: false,
      status: 409,
      reason: "The vehicle is reserved for a buyer, so no campaign can be activated.",
    };
  }
  if (input.daysInStock < PROMOTION_THRESHOLD_DAYS || input.recommendationStatus === null) {
    return {
      allowed: false,
      status: 422,
      reason: `Marketing reviews start at ${PROMOTION_THRESHOLD_DAYS} days in stock, when a campaign is recommended.`,
    };
  }
  if (input.hasActiveCampaign) {
    return { allowed: false, status: 409, reason: "A campaign is already running for this vehicle." };
  }
  if (input.hasFailedActivation) {
    return {
      allowed: false,
      status: 409,
      reason: "An activation failed and is waiting for Marketing to retry it.",
    };
  }
  if (input.recommendationStatus === "rejected") {
    return { allowed: false, status: 409, reason: "The recommendation was rejected." };
  }
  if (input.hasOpenRequest) {
    return { allowed: false, status: 409, reason: "A review request is already open for this vehicle." };
  }
  return { allowed: true };
}

export function isValidReviewReason(reason: string | null | undefined): boolean {
  return (reason?.trim().length ?? 0) >= REVIEW_REASON_MIN_LENGTH;
}

export function isValidDeclineReason(reason: string | null | undefined): boolean {
  return (reason?.trim().length ?? 0) >= DECLINE_REASON_MIN_LENGTH;
}

/** Marketing (or Dealer Admin) may decline an open request. Approval = activating a campaign. */
export function evaluateDeclineRequest(input: {
  role: UserRole;
  requestStatus: MarketingReviewRequest["status"];
}): ReviewCheck {
  if (!canReviewMarketingRequest(input.role)) {
    return {
      allowed: false,
      status: 403,
      reason: `${getRoleLabel(input.role)} can't decline review requests.`,
    };
  }
  if (input.requestStatus !== "open") {
    return { allowed: false, status: 409, reason: "Only open requests can be declined." };
  }
  return { allowed: true };
}

/** The requesting side (Sales Manager, Dealer Admin) may withdraw an open request. */
export function evaluateWithdrawRequest(input: {
  role: UserRole;
  requestStatus: MarketingReviewRequest["status"];
}): ReviewCheck {
  if (!canRequestMarketingReview(input.role)) {
    return {
      allowed: false,
      status: 403,
      reason: `${getRoleLabel(input.role)} can't withdraw review requests.`,
    };
  }
  if (input.requestStatus !== "open") {
    return { allowed: false, status: 409, reason: "Only open requests can be withdrawn." };
  }
  return { allowed: true };
}
