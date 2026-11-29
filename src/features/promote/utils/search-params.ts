import type {
  AgeingCategory,
  OlderModelRiskStatus,
  RecommendationStatus,
  UserRole,
} from "@/types/domain";
import type { SortOrder } from "@/types/inventory";
import type {
  PromotePageSize,
  PromoteQueryParams,
  PromoteSortField,
} from "@/types/promote";

export const PROMOTE_PAGE_SIZES: readonly PromotePageSize[] = [10, 20, 50];

export const DEFAULT_PROMOTE_CRITERIA: Omit<PromoteQueryParams, "role"> = {
  search: "",
  dealershipId: undefined,
  ageingCategory: undefined,
  channel: undefined,
  recommendationStatus: undefined,
  olderModel: undefined,
  sortBy: "daysInStock",
  sortOrder: "desc",
  page: 1,
  limit: 10,
};

const VALID_AGEING: readonly AgeingCategory[] = ["60-89", "90-119", "120+"];
const VALID_REC_STATUSES: readonly Extract<RecommendationStatus, "pending" | "activated">[] = [
  "pending",
  "activated",
];
const VALID_OLDER_MODEL: readonly OlderModelRiskStatus[] = ["older_model", "not_older", "unknown"];
const VALID_SORT_FIELDS: readonly PromoteSortField[] = [
  "daysInStock",
  "dailyCostEur",
  "make",
  "stockReference",
];
const VALID_SORT_ORDERS: readonly SortOrder[] = ["asc", "desc"];

function isOneOf<T extends string>(value: string | null, allowed: readonly T[]): value is T {
  return value !== null && (allowed as readonly string[]).includes(value);
}

export function parsePromoteSearchParams(
  searchParams: URLSearchParams,
  role: UserRole,
): PromoteQueryParams {
  const search = (searchParams.get("search") ?? "").trim();
  const dealershipId = searchParams.get("dealershipId")?.trim() || undefined;
  const channel = searchParams.get("channel")?.trim() || undefined;

  const rawAgeing = searchParams.get("ageingCategory");
  const ageingCategory = isOneOf(rawAgeing, VALID_AGEING) ? rawAgeing : undefined;

  const rawRec = searchParams.get("recommendationStatus");
  const recommendationStatus = isOneOf(rawRec, VALID_REC_STATUSES) ? rawRec : undefined;

  const rawOlderModel = searchParams.get("olderModel");
  const olderModel = isOneOf(rawOlderModel, VALID_OLDER_MODEL) ? rawOlderModel : undefined;

  const rawSortBy = searchParams.get("sortBy");
  const sortBy = isOneOf(rawSortBy, VALID_SORT_FIELDS)
    ? rawSortBy
    : DEFAULT_PROMOTE_CRITERIA.sortBy;

  const rawSortOrder = searchParams.get("sortOrder");
  const sortOrder = isOneOf(rawSortOrder, VALID_SORT_ORDERS)
    ? rawSortOrder
    : DEFAULT_PROMOTE_CRITERIA.sortOrder;

  const rawPage = Number(searchParams.get("page"));
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : DEFAULT_PROMOTE_CRITERIA.page;

  const rawLimit = Number(searchParams.get("limit"));
  const limit = (PROMOTE_PAGE_SIZES as readonly number[]).includes(rawLimit)
    ? (rawLimit as PromotePageSize)
    : DEFAULT_PROMOTE_CRITERIA.limit;

  return {
    role,
    search,
    dealershipId,
    ageingCategory,
    channel,
    recommendationStatus,
    olderModel,
    sortBy,
    sortOrder,
    page,
    limit,
  };
}

export function buildPromoteSearchParams(
  params: Omit<PromoteQueryParams, "role">,
): URLSearchParams {
  const next = new URLSearchParams();
  if (params.search.trim()) next.set("search", params.search.trim());
  if (params.dealershipId) next.set("dealershipId", params.dealershipId);
  if (params.ageingCategory) next.set("ageingCategory", params.ageingCategory);
  if (params.channel) next.set("channel", params.channel);
  if (params.recommendationStatus) next.set("recommendationStatus", params.recommendationStatus);
  if (params.olderModel) next.set("olderModel", params.olderModel);
  if (params.sortBy !== DEFAULT_PROMOTE_CRITERIA.sortBy) next.set("sortBy", params.sortBy);
  if (params.sortOrder !== DEFAULT_PROMOTE_CRITERIA.sortOrder) {
    next.set("sortOrder", params.sortOrder);
  }
  if (params.page !== DEFAULT_PROMOTE_CRITERIA.page) {
    next.set("page", String(params.page));
  }
  if (params.limit !== DEFAULT_PROMOTE_CRITERIA.limit) {
    next.set("limit", String(params.limit));
  }
  return next;
}

export function hasActivePromoteFilters(params: PromoteQueryParams): boolean {
  return Boolean(
    params.search ||
      params.dealershipId ||
      params.ageingCategory ||
      params.channel ||
      params.recommendationStatus ||
      params.olderModel,
  );
}
