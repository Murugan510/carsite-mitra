import type {
  AgeingCategory,
  CampaignStatus,
  CampaignType,
  Dealership,
  IsoDate,
  OlderModelRiskStatus,
  RecommendationStatus,
  RecommendedAction,
  ReviewRequestUrgency,
  UserRole,
  VehicleCategory,
  VehicleStatus,
} from "./domain";

export type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type InventoryPageSize = 10 | 20 | 50;

export type InventorySortField =
  | "daysInStock"
  | "priceEur"
  | "dateAdded"
  | "make"
  | "stockReference";

export type SortOrder = "asc" | "desc";

/**
 * Stock list views (one list, role-aware):
 * - `all`: every in-stock vehicle (sold only via the status filter)
 * - `at-risk`: in-stock vehicles aged 60+ days, incl. reserved / rejected / deferred
 * - `ready`: available, 60+ days, recommendation not rejected/deferred (promotion queue)
 */
export type StockView = "all" | "at-risk" | "ready";

export type InventoryQueryParams = {
  role?: UserRole;
  view: StockView;
  search: string;
  dealershipId?: string;
  status?: VehicleStatus;
  ageingCategory?: AgeingCategory;
  recommendationStatus?: RecommendationStatus;
  olderModel?: OlderModelRiskStatus;
  make?: string;
  sortBy: InventorySortField;
  sortOrder: SortOrder;
  page: number;
  limit: InventoryPageSize;
};

export type VehicleListItem = {
  id: string;
  stockReference: string;
  registration: string;
  make: string;
  model: string;
  year: number;
  manufacturingYear: number | null;
  vehicleAgeYears: number | null;
  olderModelStatus: OlderModelRiskStatus;
  category: VehicleCategory;
  mileageKm: number;
  priceEur: number;
  dealershipId: string;
  dealershipName: string;
  status: VehicleStatus;
  dateAdded: IsoDate;
  daysInStock: number;
  ageingCategory: AgeingCategory;
  recommendedAction: RecommendedAction;
  recommendedActionLabel: string;
  dailyCostEur: number | null;
  requiresAttention: boolean;
  recommendationId: string | null;
  recommendationStatus: RecommendationStatus | null;
  /** Active campaign if any, otherwise the most recent one. */
  campaignId: string | null;
  campaignStatus: CampaignStatus | null;
  /** Tier and daily budget of that campaign (may be above the band, or a custom budget). */
  campaignType: CampaignType | null;
  campaignDailyCostEur: number | null;
  /** Failed activation whose vehicle is now 120+: retry needs a budget on the vehicle page. */
  retryNeedsBudget: boolean;
  /** Failed activation: why Retry is refused now (same rule as the API), or null. */
  retryBlockedReason: string | null;
  /** Open Sales → Marketing review request, if any (Ready view sorts these first). */
  openReviewRequest: { id: string; urgency: ReviewRequestUrgency; requestedAt: string } | null;
  /** Whether the *requesting role* may activate now (same rule as the API). */
  canActivate: boolean;
  /** Set when the active campaign is for a lower band than the vehicle is in now. */
  upgradeTo: CampaignType | null;
};

export type InventoryFacets = {
  dealerships: Dealership[];
  makes: string[];
  /** Views the requesting role may use, in display order. */
  views: StockView[];
  /** Per-view totals within the role's scope, before other filters (tab badges). */
  viewCounts: Record<StockView, number>;
};

export type VehicleListResponse = PaginatedResponse<VehicleListItem> & {
  facets: InventoryFacets;
};
