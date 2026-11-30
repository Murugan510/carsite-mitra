import { canUseStockView, getDefaultStockView } from "@/lib/rules/permissions";
import type {
  AgeingCategory,
  RecommendationStatus,
  UserRole,
  VehicleStatus,
} from "@/types/domain";
import type {
  InventoryPageSize,
  InventoryQueryParams,
  InventorySortField,
  SortOrder,
  StockView,
} from "@/types/inventory";

export const INVENTORY_PAGE_SIZES: readonly InventoryPageSize[] = [10, 20, 50];

export const DEFAULT_INVENTORY_PARAMS: InventoryQueryParams = {
  view: "all",
  search: "",
  dealershipId: undefined,
  status: undefined,
  ageingCategory: undefined,
  recommendationStatus: undefined,
  olderModel: undefined,
  make: undefined,
  sortBy: "daysInStock",
  sortOrder: "desc",
  page: 1,
  limit: 10,
};

const VALID_VIEWS: readonly StockView[] = ["all", "at-risk", "ready"];
const VALID_REC_STATUSES: readonly RecommendationStatus[] = [
  "pending",
  "activated",
  "rejected",
  "deferred",
];
const VALID_STATUSES: readonly VehicleStatus[] = ["available", "reserved", "sold"];

/** View a role opens on when the URL has no (or a disallowed) `view`. */
export function defaultViewFor(role: UserRole | undefined): StockView {
  return role ? getDefaultStockView(role) : DEFAULT_INVENTORY_PARAMS.view;
}
const VALID_AGEING: readonly AgeingCategory[] = ["0-59", "60-89", "90-119", "120+"];
const VALID_SORT_FIELDS: readonly InventorySortField[] = [
  "daysInStock",
  "priceEur",
  "dateAdded",
  "make",
  "stockReference",
];
const VALID_SORT_ORDERS: readonly SortOrder[] = ["asc", "desc"];

function isOneOf<T extends string>(value: string | null, allowed: readonly T[]): value is T {
  return value !== null && (allowed as readonly string[]).includes(value);
}

/**
 * Parse and validate URL search params for the Inventory module.
 * Invalid or unknown values fall back to safe defaults.
 */
export function parseInventorySearchParams(
  searchParams: URLSearchParams,
  role?: UserRole,
): InventoryQueryParams {
  const rawView = searchParams.get("view");
  const view =
    isOneOf(rawView, VALID_VIEWS) && (!role || canUseStockView(role, rawView))
      ? rawView
      : defaultViewFor(role);

  const rawRecStatus = searchParams.get("recommendationStatus");
  const recommendationStatus = isOneOf(rawRecStatus, VALID_REC_STATUSES) ? rawRecStatus : undefined;

  const search = (searchParams.get("search") ?? "").trim();
  const dealershipId = searchParams.get("dealershipId")?.trim() || undefined;
  const make = searchParams.get("make")?.trim() || undefined;

  const rawStatus = searchParams.get("status");
  const status = isOneOf(rawStatus, VALID_STATUSES) ? rawStatus : undefined;

  const rawAgeing = searchParams.get("ageingCategory");
  const ageingCategory = isOneOf(rawAgeing, VALID_AGEING) ? rawAgeing : undefined;

  const rawSortBy = searchParams.get("sortBy");
  const sortBy = isOneOf(rawSortBy, VALID_SORT_FIELDS)
    ? rawSortBy
    : DEFAULT_INVENTORY_PARAMS.sortBy;

  const rawSortOrder = searchParams.get("sortOrder");
  const sortOrder = isOneOf(rawSortOrder, VALID_SORT_ORDERS)
    ? rawSortOrder
    : DEFAULT_INVENTORY_PARAMS.sortOrder;

  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : DEFAULT_INVENTORY_PARAMS.page;

  const rawLimit = Number(searchParams.get("limit"));
  const limit = (INVENTORY_PAGE_SIZES as readonly number[]).includes(rawLimit)
    ? (rawLimit as InventoryPageSize)
    : DEFAULT_INVENTORY_PARAMS.limit;

  // A URL can't filter by something the current view has no control for (same rules as
  // switching views). `olderModel` stays an API parameter with no UI, so the URL ignores it.
  return {
    ...(role ? { role } : {}),
    view,
    search,
    dealershipId,
    status: view === "ready" || (view === "at-risk" && status === "sold") ? undefined : status,
    ageingCategory: view !== "all" && ageingCategory === "0-59" ? undefined : ageingCategory,
    recommendationStatus: view === "at-risk" ? recommendationStatus : undefined,
    olderModel: undefined,
    make,
    sortBy,
    sortOrder,
    page,
    limit,
  };
}

/** Serialize typed inventory query params into a clean URLSearchParams (omitting defaults). */
export function buildInventorySearchParams(params: InventoryQueryParams): URLSearchParams {
  const next = new URLSearchParams();
  if (params.view !== defaultViewFor(params.role)) next.set("view", params.view);
  if (params.search.trim()) next.set("search", params.search.trim());
  if (params.dealershipId) next.set("dealershipId", params.dealershipId);
  if (params.status) next.set("status", params.status);
  if (params.ageingCategory) next.set("ageingCategory", params.ageingCategory);
  if (params.recommendationStatus) next.set("recommendationStatus", params.recommendationStatus);
  if (params.olderModel) next.set("olderModel", params.olderModel);
  if (params.make) next.set("make", params.make);
  if (params.sortBy !== DEFAULT_INVENTORY_PARAMS.sortBy) next.set("sortBy", params.sortBy);
  if (params.sortOrder !== DEFAULT_INVENTORY_PARAMS.sortOrder) {
    next.set("sortOrder", params.sortOrder);
  }
  if (params.page !== DEFAULT_INVENTORY_PARAMS.page) next.set("page", String(params.page));
  if (params.limit !== DEFAULT_INVENTORY_PARAMS.limit) next.set("limit", String(params.limit));
  return next;
}

export function hasActiveInventoryFilters(params: InventoryQueryParams): boolean {
  return Boolean(
    params.search ||
      params.dealershipId ||
      params.status ||
      params.ageingCategory ||
      params.recommendationStatus ||
      params.olderModel ||
      params.make,
  );
}
