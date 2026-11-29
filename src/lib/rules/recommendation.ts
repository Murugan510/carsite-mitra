import type {
  AgeingCategory,
  RecommendationDecision,
  RecommendationStatus,
  UserRole,
  VehicleStatus,
} from "@/types/domain";

import { getAgeingRule, PROMOTION_THRESHOLD_DAYS } from "./ageing";
import { canActivateCampaign, canRejectOrDeferRecommendation, getRoleLabel } from "./permissions";

export type VehicleFlagExplanation = {
  ageingCategory: AgeingCategory;
  flagged: boolean;
  headline: string;
  detail: string;
};

export type DecisionEligibility = {
  allowed: boolean;
  reason: string | null;
  errorStatus: 403 | 409 | 422 | null;
};

/**
 * Deterministic, explainable summary of why a vehicle is (or is not) flagged
 * for Sales Health attention. Never uses AI/ML claims.
 */
export function explainVehicleFlag(input: {
  daysInStock: number;
  status: VehicleStatus;
  hasActiveCampaign: boolean;
  recommendationStatus: RecommendationStatus | null;
}): VehicleFlagExplanation {
  const rule = getAgeingRule(input.daysInStock);

  if (input.status === "sold") {
    return {
      ageingCategory: rule.category,
      flagged: false,
      headline: "Vehicle sold — no longer in stock",
      detail: `Sold vehicles are excluded from active stock and ageing attention queues (was in the ${rule.category} day band at ${input.daysInStock} days).`,
    };
  }

  if (input.daysInStock < PROMOTION_THRESHOLD_DAYS) {
    const daysToThreshold = PROMOTION_THRESHOLD_DAYS - input.daysInStock;
    return {
      ageingCategory: rule.category,
      flagged: false,
      headline: "Within standard monitoring window",
      detail: `At ${input.daysInStock} days in stock, this vehicle is in the 0–59 day band. Promotional intervention begins at ${PROMOTION_THRESHOLD_DAYS} days (${daysToThreshold} ${daysToThreshold === 1 ? "day" : "days"} remaining).`,
    };
  }

  if (input.hasActiveCampaign) {
    return {
      ageingCategory: rule.category,
      flagged: false,
      headline: "Promotional campaign is currently active",
      detail: `At ${input.daysInStock} days (${rule.category} band), the vehicle meets the ${rule.actionLabel.toLowerCase()} threshold and already has an active campaign running.`,
    };
  }

  if (input.status === "reserved") {
    return {
      ageingCategory: rule.category,
      flagged: true,
      headline: "Aged 60+ days and currently reserved",
      detail: `At ${input.daysInStock} days (${rule.category} band), this vehicle has crossed the ${rule.minDays}-day threshold. Demo assumption: campaign activation is blocked while reserved for a buyer.`,
    };
  }

  const decisionSuffix =
    input.recommendationStatus === "rejected"
      ? " Recommendation was rejected; you may still review or activate later."
      : input.recommendationStatus === "deferred"
        ? " Recommendation is currently deferred."
        : "";

  return {
    ageingCategory: rule.category,
    flagged: true,
    headline: `Requires attention (${rule.category} days in stock)`,
    detail: `In stock for ${input.daysInStock} days with no active campaign, crossing the ${rule.minDays}-day threshold for ${rule.actionLabel}.${decisionSuffix}`,
  };
}

/**
 * Centralised eligibility check for recommendation decisions.
 * Used by both the UI (for disabled/explanation states) and the mock API (authoritative).
 */
export function evaluateRecommendationDecision(input: {
  vehicleStatus: VehicleStatus;
  daysInStock: number;
  hasActiveCampaign: boolean;
  recommendationStatus: RecommendationStatus;
  decision: RecommendationDecision;
  role: UserRole;
}): DecisionEligibility {
  if (input.vehicleStatus === "sold") {
    return {
      allowed: false,
      reason: "Vehicle is already sold. Recommendations and campaigns cannot be changed.",
      errorStatus: 409,
    };
  }

  if (input.daysInStock < PROMOTION_THRESHOLD_DAYS) {
    return {
      allowed: false,
      reason: `Vehicle has not reached the ${PROMOTION_THRESHOLD_DAYS}-day promotion threshold.`,
      errorStatus: 422,
    };
  }

  if (input.decision === "activate") {
    if (!canActivateCampaign(input.role)) {
      return {
        allowed: false,
        reason: `${getRoleLabel(input.role)} does not have permission to activate campaigns.`,
        errorStatus: 403,
      };
    }
    if (input.vehicleStatus === "reserved") {
      return {
        allowed: false,
        reason:
          "Vehicle is reserved for a buyer. Demo rule blocks activating a new promotional campaign while reserved.",
        errorStatus: 409,
      };
    }
    if (input.hasActiveCampaign || input.recommendationStatus === "activated") {
      return {
        allowed: false,
        reason: "An active campaign is already running for this vehicle.",
        errorStatus: 409,
      };
    }
    return { allowed: true, reason: null, errorStatus: null };
  }

  if (!canRejectOrDeferRecommendation(input.role)) {
    return {
      allowed: false,
      reason: `${getRoleLabel(input.role)} does not have permission to ${input.decision} recommendations.`,
      errorStatus: 403,
    };
  }

  if (input.hasActiveCampaign || input.recommendationStatus === "activated") {
    return {
      allowed: false,
      reason: "Cannot reject or defer a recommendation after its campaign has been activated.",
      errorStatus: 409,
    };
  }

  return { allowed: true, reason: null, errorStatus: null };
}
