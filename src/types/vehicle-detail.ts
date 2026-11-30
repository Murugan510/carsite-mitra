import type { AgeingRule } from "@/lib/rules/ageing";
import type { OlderModelAssessment } from "@/lib/rules/older-model";
import type { VehicleFlagExplanation } from "@/lib/rules/recommendation";
import type {
  Campaign,
  CampaignHistoryRecord,
  CampaignType,
  Dealership,
  InventoryHistoryRecord,
  MarketingReviewRequest,
  Recommendation,
  ReviewRequestUrgency,
  RecommendationDecision,
  UserRole,
  Vehicle,
} from "@/types/domain";

export type VehicleDetail = {
  vehicle: Vehicle;
  dealership: Dealership;
  daysInStock: number;
  rule: AgeingRule;
  olderModel: OlderModelAssessment;
  flagExplanation: VehicleFlagExplanation;
  recommendation: Recommendation | null;
  campaigns: Campaign[];
  inventoryHistory: InventoryHistoryRecord[];
  campaignHistory: CampaignHistoryRecord[];
  /** Sales → Marketing review requests for this vehicle, newest first. */
  reviewRequests: MarketingReviewRequest[];
};

/** `POST /api/vehicles/{id}/review-requests`: Sales asks Marketing to review the vehicle. */
export type RequestMarketingReviewInput = {
  vehicleId: string;
  role: UserRole;
  reason: string;
  salesContext?: string;
  urgency: ReviewRequestUrgency;
};

/** `POST /api/review-requests/{id}/decline` (Marketing, reason required). */
export type DeclineReviewRequestInput = {
  requestId: string;
  role: UserRole;
  reason: string;
};

/** `POST /api/review-requests/{id}/withdraw` (the requesting side). */
export type WithdrawReviewRequestInput = {
  requestId: string;
  role: UserRole;
};

export type DecideRecommendationInput = {
  vehicleId: string;
  recommendationId: string;
  decision: RecommendationDecision;
  role: UserRole;
  note?: string;
  /**
   * Whole €/day. Optional for Social media / TikTok (defaults to the brief rate); required
   * for the escalated tier, which has no stated cost.
   */
  dailyBudgetEur?: number;
  /** Tier to activate; defaults to the age band's recommendation. Never lower. */
  campaignType?: CampaignType;
  /** Required when `campaignType` is above the recommendation (urgent case). */
  urgentReason?: string;
  /** Escalated tier only: optional extra intervention, e.g. a price review. */
  interventionNote?: string;
  idempotencyKey?: string;
  /** Demo control to deterministically exercise activation failure & retry. */
  simulateFailure?: boolean;
};

export type RetryCampaignInput = {
  campaignId: string;
  role: UserRole;
  simulateFailure?: boolean;
  /** Required when the vehicle has moved into the 120+ band since the failed attempt. */
  dailyBudgetEur?: number;
};

export type CancelCampaignInput = {
  campaignId: string;
  role: UserRole;
};

/** `PATCH /api/campaigns/{id}/budget`: any active campaign. Whole euros per day. */
export type UpdateCampaignBudgetInput = {
  campaignId: string;
  role: UserRole;
  dailyBudgetEur: number;
};

/**
 * `POST /api/campaigns/{id}/upgrade`: replace an active campaign with a higher tier in one
 * step. `targetType` defaults to the vehicle's current band; a tier above the band needs
 * `urgentReason`. `dailyBudgetEur` defaults to the brief rate (required for escalated).
 */
export type UpgradeCampaignInput = {
  campaignId: string;
  role: UserRole;
  targetType?: CampaignType;
  urgentReason?: string;
  interventionNote?: string;
  dailyBudgetEur?: number;
  idempotencyKey?: string;
};
