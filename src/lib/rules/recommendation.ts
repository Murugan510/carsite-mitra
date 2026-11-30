import type {
  AgeingCategory,
  Campaign,
  CampaignType,
  Recommendation,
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

export type CampaignLifecycleKind =
  | "never_promoted"
  | "active"
  | "cancelled"
  | "stopped_sold"
  | "activation_failed";

export type CampaignLifecycleSummary = {
  kind: CampaignLifecycleKind;
  label: string;
};

/**
 * True when the recommendation's linked campaign failed to activate and has not been
 * retried successfully. Activation is then blocked so the failure is resolved via retry
 * rather than by creating a duplicate campaign.
 */
export function hasPendingFailedActivation(
  recommendation: { campaignId: string | null } | null | undefined,
  campaigns: readonly Pick<Campaign, "id" | "status">[],
): boolean {
  if (!recommendation?.campaignId) return false;
  return campaigns.some(
    (c) => c.id === recommendation.campaignId && c.status === "activation_failed",
  );
}

/**
 * Why a failed activation cannot be retried right now, or `null` when it can.
 * Shared by the mock API (authoritative, 409) and every Retry button (disabled + tooltip).
 * A rejected recommendation is declined, so its failed campaign cannot be revived by retry.
 */
export function getRetryBlockReason(input: {
  vehicleStatus: VehicleStatus;
  hasOtherActiveCampaign: boolean;
  recommendationStatus?: RecommendationStatus | null;
}): string | null {
  if (input.vehicleStatus === "sold") return "Cannot retry: the vehicle has been sold.";
  if (input.vehicleStatus === "reserved") {
    return "Cannot retry while the vehicle is reserved for a buyer.";
  }
  if (input.hasOtherActiveCampaign) {
    return "Another campaign is already active for this vehicle.";
  }
  if (input.recommendationStatus === "rejected") {
    return "The recommendation was rejected, so this activation cannot be retried.";
  }
  return null;
}

/**
 * Campaign type a failed activation is retried as: the vehicle's current band, like a new
 * activation. `null` when the band is unchanged (an entered 120+ budget is then kept).
 */
export function getRetryBandChange(
  campaignType: CampaignType,
  daysInStock: number,
): CampaignType | null {
  const current = getCampaignTypeForDays(daysInStock);
  return current && current !== campaignType ? current : null;
}

/** A retry that moves into the 120+ band needs a daily budget, like a 120+ activation. */
export function retryRequiresBudget(campaignType: CampaignType, daysInStock: number): boolean {
  return getRetryBandChange(campaignType, daysInStock) === "escalated_intervention";
}

/**
 * Derives the vehicle's promotional lifecycle state strictly from existing
 * campaign records and vehicle status — never inferred from vehicle age alone.
 */
export function describeCampaignLifecycle(
  campaigns: readonly Pick<Campaign, "status">[],
  vehicleStatus: VehicleStatus,
): CampaignLifecycleSummary {
  if (campaigns.length === 0) {
    return { kind: "never_promoted", label: "Never promoted" };
  }
  if (campaigns.some((c) => c.status === "active")) {
    return { kind: "active", label: "Previously promoted, currently active" };
  }
  const latest = campaigns[0];
  if (vehicleStatus === "sold" || latest.status === "stopped") {
    return { kind: "stopped_sold", label: "Campaign stopped because vehicle was sold" };
  }
  if (latest.status === "activation_failed") {
    return { kind: "activation_failed", label: "Previous activation failed" };
  }
  return { kind: "cancelled", label: "Previously promoted, cancelled" };
}

/**
 * Deterministic, explainable summary of why a vehicle is (or is not) flagged
 * for Sales Health attention. Never uses AI/ML claims.
 */
export function explainVehicleFlag(input: {
  daysInStock: number;
  status: VehicleStatus;
  hasActiveCampaign: boolean;
  recommendationStatus: RecommendationStatus | null;
  hasPreviousCampaigns?: boolean;
}): VehicleFlagExplanation {
  const rule = getAgeingRule(input.daysInStock);
  const neverPromoted120Plus =
    rule.category === "120+" && input.hasPreviousCampaigns === false && !input.hasActiveCampaign;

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
      headline: neverPromoted120Plus
        ? "First-time intervention overdue · Reserved"
        : "Aged 60+ days and currently reserved",
      detail: neverPromoted120Plus
        ? `This vehicle has exceeded the 120-day ageing threshold and has no previous promotional campaign. At ${input.daysInStock} days, campaign activation is blocked while reserved for a buyer.`
        : `At ${input.daysInStock} days (${rule.category} band), this vehicle has crossed the ${rule.minDays}-day threshold. Demo assumption: campaign activation is blocked while reserved for a buyer.`,
    };
  }

  const decisionSuffix =
    input.recommendationStatus === "rejected"
      ? " Recommendation was rejected, so it is excluded from the attention and promotion queues."
      : input.recommendationStatus === "deferred"
        ? " Recommendation is deferred; it can still be activated from this page when ready."
        : "";

  return {
    ageingCategory: rule.category,
    flagged: true,
    headline: neverPromoted120Plus
      ? "First-time intervention overdue"
      : `Requires attention (${rule.category} days in stock)`,
    detail: neverPromoted120Plus
      ? `This vehicle has exceeded the 120-day ageing threshold and has no previous promotional campaign. Eligible for ${rule.actionLabel}.${decisionSuffix}`
      : `In stock for ${input.daysInStock} days with no active campaign, crossing the ${rule.minDays}-day threshold for ${rule.actionLabel}.${decisionSuffix}`,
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
  /** The recommendation's latest campaign failed to activate and is awaiting retry. */
  hasFailedActivation?: boolean;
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
    if (input.hasFailedActivation) {
      return {
        allowed: false,
        reason:
          "The previous activation failed. Retry that campaign instead of creating a duplicate.",
        errorStatus: 409,
      };
    }
    if (input.recommendationStatus === "rejected") {
      return {
        allowed: false,
        reason: "Recommendation was rejected and cannot be activated.",
        errorStatus: 409,
      };
    }
    // Deferred = postponed, not declined: it may be activated later.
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

  // Rejected is a final decline; deferring it would reopen it for activation.
  if (input.recommendationStatus === "rejected") {
    return {
      allowed: false,
      reason: "Recommendation was already rejected.",
      errorStatus: 409,
    };
  }

  if (input.decision === "defer" && input.recommendationStatus === "deferred") {
    return {
      allowed: false,
      reason: "Recommendation is already deferred.",
      errorStatus: 409,
    };
  }

  return { allowed: true, reason: null, errorStatus: null };
}

/**
 * Campaign type for a promotion band. `null` below the promotion threshold
 * (standard monitoring is not a campaign).
 */
export function getCampaignTypeForDays(daysInStock: number): CampaignType | null {
  const rule = getAgeingRule(daysInStock);
  return rule.action === "standard_monitoring" ? null : rule.action;
}

/**
 * A recommendation awaiting action (pending or deferred) always reflects the vehicle's
 * *current* ageing band, so its action, channel and cost never disagree with the band
 * a campaign would be created in. Activated and rejected recommendations are decisions
 * about the band they were made in, so they are returned unchanged.
 */
export function alignRecommendationWithBand(
  recommendation: Recommendation,
  daysInStock: number,
): Recommendation {
  if (recommendation.status !== "pending" && recommendation.status !== "deferred") {
    return recommendation;
  }
  const rule = getAgeingRule(daysInStock);
  const type = getCampaignTypeForDays(daysInStock);
  if (!type || recommendation.ageingCategory === rule.category) return recommendation;
  return {
    ...recommendation,
    ageingCategory: rule.category,
    action: type,
    channel: rule.channel,
    dailyCostEur: rule.dailyCostEur,
    reason: `In stock for ${daysInStock} days, crossing the ${rule.minDays}-day threshold for ${rule.actionLabel}.`,
  };
}

const CAMPAIGN_TYPE_RANK: Record<CampaignType, number> = {
  social_media_promotion: 1,
  enhanced_tiktok_promotion: 2,
  escalated_intervention: 3,
};

/**
 * The campaign type an *active* campaign should move up to, or `null` when it already
 * matches (or exceeds) the vehicle's current band. Upgrades only go up, never down.
 */
export function getUpgradeTarget(
  campaignType: CampaignType,
  daysInStock: number,
): CampaignType | null {
  const target = getCampaignTypeForDays(daysInStock);
  if (!target) return null;
  return CAMPAIGN_TYPE_RANK[target] > CAMPAIGN_TYPE_RANK[campaignType] ? target : null;
}
