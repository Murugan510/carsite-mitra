import type { AgeingRule } from "@/lib/rules/ageing";
import type { OlderModelAssessment } from "@/lib/rules/older-model";
import type { VehicleFlagExplanation } from "@/lib/rules/recommendation";
import type {
  Campaign,
  CampaignHistoryRecord,
  Dealership,
  InventoryHistoryRecord,
  Recommendation,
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
};

export type DecideRecommendationInput = {
  vehicleId: string;
  recommendationId: string;
  decision: RecommendationDecision;
  role: UserRole;
  note?: string;
  /** Required when activating a 120+ recommendation (no stated cost in the brief). Whole €/day. */
  dailyBudgetEur?: number;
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

/** `PATCH /api/campaigns/{id}/budget`: 120+ escalated campaigns only. Whole euros per day. */
export type UpdateCampaignBudgetInput = {
  campaignId: string;
  role: UserRole;
  dailyBudgetEur: number;
};

/**
 * `POST /api/campaigns/{id}/upgrade`: replace an active campaign with one for the vehicle's
 * current (higher) band. `dailyBudgetEur` is required when the new band is 120+.
 */
export type UpgradeCampaignInput = {
  campaignId: string;
  role: UserRole;
  dailyBudgetEur?: number;
  idempotencyKey?: string;
};
