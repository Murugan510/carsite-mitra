import type {
  AgeingCategory,
  OlderModelRiskStatus,
  RecommendationStatus,
  UserRole,
  VehicleStatus,
} from "@/types/domain";
import type { SalesHealthPageSize, SalesHealthQueryParams } from "@/types/sales-health";

export const SALES_HEALTH_PAGE_SIZES: readonly SalesHealthPageSize[] = [10, 20, 50];

export const DEFAULT_SALES_HEALTH_CRITERIA: Omit<SalesHealthQueryParams, "role"> = {
  search: "",
  dealershipId: undefined,
  ageingCategory: undefined,
  olderModel: undefined,
  status: undefined,
  recommendationStatus: undefined,
  page: 1,
  limit: 10,
};

const VALID_AGEING: readonly AgeingCategory[] = ["60-89", "90-119", "120+"];
const VALID_OLDER_MODEL: readonly OlderModelRiskStatus[] = ["older_model", "not_older", "unknown"];
const VALID_STATUSES: readonly Exclude<VehicleStatus, "sold">[] = ["available", "reserved"];
const VALID_REC_STATUSES: readonly RecommendationStatus[] = [
  "pending",
  "activated",
  "rejected",
  "deferred",
];

function isOneOf<T extends string>(value: string | null, allowed: readonly T[]): value is T {
  return value !== null && (allowed as readonly string[]).includes(value);
}

export function parseSalesHealthSearchParams(
  searchParams: URLSearchParams,
  role: UserRole,
): SalesHealthQueryParams {
  const search = (searchParams.get("search") ?? "").trim();
  const dealershipId = searchParams.get("dealershipId")?.trim() || undefined;

  const rawAgeing = searchParams.get("ageingCategory");
  const ageingCategory = isOneOf(rawAgeing, VALID_AGEING) ? rawAgeing : undefined;

  const rawOlderModel = searchParams.get("olderModel");
  const olderModel = isOneOf(rawOlderModel, VALID_OLDER_MODEL) ? rawOlderModel : undefined;

  const rawStatus = searchParams.get("status");
  const status = isOneOf(rawStatus, VALID_STATUSES) ? rawStatus : undefined;

  const rawRec = searchParams.get("recommendationStatus");
  const recommendationStatus = isOneOf(rawRec, VALID_REC_STATUSES) ? rawRec : undefined;

  const rawPage = Number(searchParams.get("page"));
  const page =
    Number.isInteger(rawPage) && rawPage >= 1
      ? rawPage
      : DEFAULT_SALES_HEALTH_CRITERIA.page;

  const rawLimit = Number(searchParams.get("limit"));
  const limit = (SALES_HEALTH_PAGE_SIZES as readonly number[]).includes(rawLimit)
    ? (rawLimit as SalesHealthPageSize)
    : DEFAULT_SALES_HEALTH_CRITERIA.limit;

  return {
    role,
    search,
    dealershipId,
    ageingCategory,
    olderModel,
    status,
    recommendationStatus,
    page,
    limit,
  };
}

export function buildSalesHealthSearchParams(
  params: Omit<SalesHealthQueryParams, "role">,
): URLSearchParams {
  const next = new URLSearchParams();
  if (params.search.trim()) next.set("search", params.search.trim());
  if (params.dealershipId) next.set("dealershipId", params.dealershipId);
  if (params.ageingCategory) next.set("ageingCategory", params.ageingCategory);
  if (params.olderModel) next.set("olderModel", params.olderModel);
  if (params.status) next.set("status", params.status);
  if (params.recommendationStatus) next.set("recommendationStatus", params.recommendationStatus);
  if (params.page !== DEFAULT_SALES_HEALTH_CRITERIA.page) {
    next.set("page", String(params.page));
  }
  if (params.limit !== DEFAULT_SALES_HEALTH_CRITERIA.limit) {
    next.set("limit", String(params.limit));
  }
  return next;
}

export function hasActiveSalesHealthFilters(params: SalesHealthQueryParams): boolean {
  return Boolean(
    params.search ||
      params.dealershipId ||
      params.ageingCategory ||
      params.olderModel ||
      params.status ||
      params.recommendationStatus,
  );
}
