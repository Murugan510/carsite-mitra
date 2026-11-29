import type { VehicleFlagExplanation } from "@/lib/rules/recommendation";
import type {
  AgeingCategory,
  Dealership,
  RecommendationStatus,
  RecommendedAction,
  UserRole,
  VehicleStatus,
} from "./domain";
import type { PaginatedResponse } from "./inventory";

export type SalesHealthPageSize = 10 | 20 | 50;

export type SalesHealthQueryParams = {
  role: UserRole;
  search: string;
  dealershipId?: string;
  ageingCategory?: AgeingCategory;
  status?: Exclude<VehicleStatus, "sold">;
  recommendationStatus?: RecommendationStatus;
  page: number;
  limit: SalesHealthPageSize;
};

export type SalesHealthItem = {
  vehicleId: string;
  stockReference: string;
  registration: string;
  make: string;
  model: string;
  year: number;
  priceEur: number;
  dealershipId: string;
  dealershipName: string;
  status: VehicleStatus;
  daysInStock: number;
  ageingCategory: AgeingCategory;
  requiresAttention: boolean;
  flagExplanation: VehicleFlagExplanation;
  recommendedAction: RecommendedAction;
  recommendedActionLabel: string;
  channel: string;
  dailyCostEur: number | null;
  recommendationStatus: RecommendationStatus | null;
};

export type SalesHealthSummary = {
  scopedAtRiskCount: number;
  requiringAttentionCount: number;
  band60to89Count: number;
  band90to119Count: number;
  band120PlusCount: number;
  assignedDealershipNames: string[] | null;
};

export type SalesHealthResponse = PaginatedResponse<SalesHealthItem> & {
  summary: SalesHealthSummary;
  facets: {
    dealerships: Dealership[];
  };
};
