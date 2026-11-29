import type { VehicleFlagExplanation } from "@/lib/rules/recommendation";
import type {
  AgeingCategory,
  CampaignStatus,
  Dealership,
  OlderModelRiskStatus,
  RecommendationStatus,
  RecommendedAction,
  UserRole,
  VehicleStatus,
} from "./domain";
import type { PaginatedResponse, SortOrder } from "./inventory";

export type PromotePageSize = 10 | 20 | 50;

export type PromoteSortField = "daysInStock" | "dailyCostEur" | "make" | "stockReference";

export type PromoteQueryParams = {
  role: UserRole;
  search: string;
  dealershipId?: string;
  ageingCategory?: AgeingCategory;
  channel?: string;
  recommendationStatus?: Extract<RecommendationStatus, "pending" | "activated">;
  olderModel?: OlderModelRiskStatus;
  sortBy: PromoteSortField;
  sortOrder: SortOrder;
  page: number;
  limit: PromotePageSize;
};

export type PromoteItem = {
  vehicleId: string;
  stockReference: string;
  registration: string;
  make: string;
  model: string;
  year: number;
  manufacturingYear: number | null;
  vehicleAgeYears: number | null;
  olderModelStatus: OlderModelRiskStatus;
  olderModelExplanation: string;
  dealershipId: string;
  dealershipName: string;
  vehicleStatus: VehicleStatus;
  daysInStock: number;
  ageingCategory: AgeingCategory;
  recommendedAction: RecommendedAction;
  recommendedActionLabel: string;
  channel: string;
  dailyCostEur: number | null;
  flagExplanation: VehicleFlagExplanation;
  recommendationId: string;
  recommendationStatus: RecommendationStatus;
  campaignId: string | null;
  campaignStatus: CampaignStatus | null;
  canActivate: boolean;
};

export type PromoteSummary = {
  totalEligibleVehicles: number;
  readyToPromoteCount: number;
  activeCampaignsCount: number;
  failedActivationsCount: number;
  olderModelCount: number;
};

export type PromoteResponse = PaginatedResponse<PromoteItem> & {
  summary: PromoteSummary;
  facets: {
    dealerships: Dealership[];
    channels: string[];
  };
};
