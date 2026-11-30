import type { CampaignPageSize, CampaignQueryParams, CampaignSortField } from "@/types/campaigns";
import type { CampaignStatus, UserRole } from "@/types/domain";
import type { SortOrder } from "@/types/inventory";

export const CAMPAIGN_PAGE_SIZES: readonly CampaignPageSize[] = [10, 20, 50];

export const DEFAULT_CAMPAIGN_PARAMS: CampaignQueryParams = {
  search: "",
  dealershipId: undefined,
  status: undefined,
  channel: undefined,
  sortBy: "createdAt",
  sortOrder: "desc",
  page: 1,
  limit: 10,
};

const VALID_STATUSES: readonly CampaignStatus[] = [
  "active",
  "activation_failed",
  "cancelled",
  "stopped",
  "upgraded",
];
const VALID_SORT_FIELDS: readonly CampaignSortField[] = [
  "createdAt",
  "activatedAt",
  "dailyCostEur",
  "daysInStock",
];
const VALID_SORT_ORDERS: readonly SortOrder[] = ["asc", "desc"];

function isOneOf<T extends string>(value: string | null, allowed: readonly T[]): value is T {
  return value !== null && (allowed as readonly string[]).includes(value);
}

export function parseCampaignSearchParams(
  searchParams: URLSearchParams,
  role?: UserRole,
): CampaignQueryParams {
  const search = (searchParams.get("search") ?? "").trim();
  const dealershipId = searchParams.get("dealershipId")?.trim() || undefined;
  const channel = searchParams.get("channel")?.trim() || undefined;

  const rawStatus = searchParams.get("status");
  const status = isOneOf(rawStatus, VALID_STATUSES) ? rawStatus : undefined;

  const rawSortBy = searchParams.get("sortBy");
  const sortBy = isOneOf(rawSortBy, VALID_SORT_FIELDS)
    ? rawSortBy
    : DEFAULT_CAMPAIGN_PARAMS.sortBy;

  const rawSortOrder = searchParams.get("sortOrder");
  const sortOrder = isOneOf(rawSortOrder, VALID_SORT_ORDERS)
    ? rawSortOrder
    : DEFAULT_CAMPAIGN_PARAMS.sortOrder;

  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : DEFAULT_CAMPAIGN_PARAMS.page;

  const rawLimit = Number(searchParams.get("limit"));
  const limit = (CAMPAIGN_PAGE_SIZES as readonly number[]).includes(rawLimit)
    ? (rawLimit as CampaignPageSize)
    : DEFAULT_CAMPAIGN_PARAMS.limit;

  return {
    ...(role ? { role } : {}),
    search,
    dealershipId,
    status,
    channel,
    sortBy,
    sortOrder,
    page,
    limit,
  };
}

export function buildCampaignSearchParams(params: CampaignQueryParams): URLSearchParams {
  const next = new URLSearchParams();
  if (params.search.trim()) next.set("search", params.search.trim());
  if (params.dealershipId) next.set("dealershipId", params.dealershipId);
  if (params.status) next.set("status", params.status);
  if (params.channel) next.set("channel", params.channel);
  if (params.sortBy !== DEFAULT_CAMPAIGN_PARAMS.sortBy) next.set("sortBy", params.sortBy);
  if (params.sortOrder !== DEFAULT_CAMPAIGN_PARAMS.sortOrder) {
    next.set("sortOrder", params.sortOrder);
  }
  if (params.page !== DEFAULT_CAMPAIGN_PARAMS.page) next.set("page", String(params.page));
  if (params.limit !== DEFAULT_CAMPAIGN_PARAMS.limit) next.set("limit", String(params.limit));
  return next;
}

export function hasActiveCampaignFilters(params: CampaignQueryParams): boolean {
  return Boolean(params.search || params.dealershipId || params.status || params.channel);
}
