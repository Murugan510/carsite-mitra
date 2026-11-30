import type {
  CampaignHistoryRecord,
  CampaignStatus,
  CampaignType,
  Dealership,
  IsoDateTime,
  UserRole,
  VehicleStatus,
} from "./domain";
import type { PaginatedResponse, SortOrder } from "./inventory";
import type { CampaignPerformanceItem } from "./performance";

export type CampaignPageSize = 10 | 20 | 50;

export type CampaignSortField =
  | "createdAt"
  | "activatedAt"
  | "dailyCostEur"
  | "daysInStock";

export type CampaignQueryParams = {
  role?: UserRole;
  search: string;
  dealershipId?: string;
  status?: CampaignStatus;
  channel?: string;
  sortBy: CampaignSortField;
  sortOrder: SortOrder;
  page: number;
  limit: CampaignPageSize;
};

export type CampaignListItem = {
  id: string;
  vehicleId: string;
  stockReference: string;
  registration: string;
  make: string;
  model: string;
  year: number;
  dealershipId: string;
  dealershipName: string;
  vehicleStatus: VehicleStatus;
  daysInStock: number;
  type: CampaignType;
  actionLabel: string;
  channel: string;
  dailyCostEur: number | null;
  status: CampaignStatus;
  createdAt: IsoDateTime;
  activatedAt: IsoDateTime | null;
  endedAt: IsoDateTime | null;
  /** For `activation_failed` campaigns: why Retry is refused now, or null when it is allowed. */
  retryBlockedReason: string | null;
  /** The vehicle moved into 120+ since the failed attempt: retry needs a budget (vehicle page). */
  retryNeedsBudget: boolean;
  /** Set when the tier was chosen above the age-band recommendation. */
  urgentReason: string | null;
  /** Escalated tier: optional extra intervention alongside Social + TikTok. */
  interventionNote: string | null;
};

export type CampaignSummary = {
  total: number;
  active: number;
  activationFailed: number;
  cancelled: number;
  stopped: number;
  upgraded: number;
  activeDailySpendEur: number;
};

export type CampaignFacets = {
  dealerships: Dealership[];
  channels: string[];
};

export type CampaignListResponse = PaginatedResponse<CampaignListItem> & {
  summary: CampaignSummary;
  facets: CampaignFacets;
};

export type CampaignDetail = {
  item: CampaignListItem;
  history: CampaignHistoryRecord[];
  /** Outcome indicators for this campaign (sample/demo data), shown only here, not in Insights. */
  performance: CampaignPerformanceItem;
};
