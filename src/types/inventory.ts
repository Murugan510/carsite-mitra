import type {
  AgeingCategory,
  CampaignStatus,
  Dealership,
  IsoDate,
  OlderModelRiskStatus,
  RecommendedAction,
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

export type InventoryQueryParams = {
  role?: UserRole;
  search: string;
  dealershipId?: string;
  status?: VehicleStatus;
  ageingCategory?: AgeingCategory;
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
  campaignStatus: CampaignStatus | null;
};

export type InventoryFacets = {
  dealerships: Dealership[];
  makes: string[];
};

export type VehicleListResponse = PaginatedResponse<VehicleListItem> & {
  facets: InventoryFacets;
};
