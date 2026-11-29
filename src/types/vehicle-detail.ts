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
  idempotencyKey?: string;
  /** Demo control to deterministically exercise activation failure & retry. */
  simulateFailure?: boolean;
};

export type RetryCampaignInput = {
  campaignId: string;
  role: UserRole;
  simulateFailure?: boolean;
};

export type CancelCampaignInput = {
  campaignId: string;
  role: UserRole;
};
