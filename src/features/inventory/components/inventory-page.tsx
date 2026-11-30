"use client";

import { AlertCircle, CarFront, RotateCw, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { CANCEL_CAMPAIGN_CONFIRM } from "@/lib/cancel-campaign-copy";
import { useDemoRole } from "@/lib/demo-role";
import { MockApiError } from "@/lib/mock-api";
import {
  canActivateCampaign,
  canRetryOrCancelCampaign,
  getStockViews,
  isDealershipInScope,
} from "@/lib/rules/permissions";
import type {
  InventoryPageSize,
  InventoryQueryParams,
  InventorySortField,
  StockView,
} from "@/types/inventory";

import { useInventoryQuery } from "../hooks/use-inventory-query";
import { useStockActions } from "../hooks/use-stock-actions";
import {
  buildInventorySearchParams,
  DEFAULT_INVENTORY_PARAMS,
  hasActiveInventoryFilters,
  parseInventorySearchParams,
} from "../utils/search-params";
import {
  InventoryFilters,
  type InventoryFilterPatch,
} from "./inventory-filters";
import { InventoryPagination } from "./inventory-pagination";
import { InventorySkeleton } from "./inventory-skeleton";
import { InventoryTable, type StockRowActions } from "./inventory-table";
import { STOCK_VIEW_META, StockViewTabs } from "./stock-view-tabs";

const SEARCH_DEBOUNCE_MS = 250;

export function InventoryPage() {
  const { role } = useDemoRole();
  const router = useRouter();
  const pathname = usePathname();
  const rawSearchParams = useSearchParams();

  const params = useMemo(
    () =>
      parseInventorySearchParams(
        new URLSearchParams(rawSearchParams.toString()),
        role,
      ),
    [rawSearchParams, role],
  );

  const [searchInput, setSearchInput] = useState(params.search);
  const [prevUrlSearch, setPrevUrlSearch] = useState(params.search);
  // Cancel is irreversible, so the row's Cancel asks first.
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  if (prevUrlSearch !== params.search) {
    setPrevUrlSearch(params.search);
    setSearchInput(params.search);
  }

  const updateUrl = (next: InventoryQueryParams) => {
    const qs = buildInventorySearchParams(next).toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === params.search) return;

    const timer = setTimeout(() => {
      updateUrl({ ...params, search: trimmed, page: 1 });
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, params]);

  useEffect(() => {
    if (
      params.dealershipId &&
      !isDealershipInScope(role, params.dealershipId)
    ) {
      updateUrl({ ...params, dealershipId: undefined, page: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, params.dealershipId]);

  const { data, error, isPending, isFetching, refetch } =
    useInventoryQuery(params);
  const stockActions = useStockActions();
  // Errors belong to the role that caused them; clear them on a role switch.
  useEffect(() => {
    stockActions.clearError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  const activeFilters = hasActiveInventoryFilters(params);
  const isForbidden = error instanceof MockApiError && error.status === 403;
  const views = getStockViews(role);

  // Row actions appear only in the promotion queue, and only for roles that can act there.
  const canActInReadyView =
    canActivateCampaign(role) || canRetryOrCancelCampaign(role);
  const rowActions: StockRowActions | undefined =
    params.view === "ready" && canActInReadyView
      ? {
          canManageCampaigns: canRetryOrCancelCampaign(role),
          isMutating: stockActions.isMutating,
          onActivate: stockActions.activate,
          onRetry: stockActions.retry,
          onCancel: setCancelTargetId,
        }
      : undefined;

  const handleViewChange = (view: StockView) => {
    stockActions.clearError();
    // Filters that only make sense in one view are dropped when switching.
    updateUrl({
      ...params,
      view,
      status:
        view === "ready" || (view === "at-risk" && params.status === "sold")
          ? undefined
          : params.status,
      recommendationStatus:
        view === "at-risk" ? params.recommendationStatus : undefined,
      ageingCategory:
        view !== "all" && params.ageingCategory === "0-59"
          ? undefined
          : params.ageingCategory,
      page: 1,
    });
  };

  const handleFilterChange = (patch: InventoryFilterPatch) => {
    updateUrl({ ...params, ...patch, page: 1 });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    updateUrl({
      ...DEFAULT_INVENTORY_PARAMS,
      role: params.role,
      view: params.view,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
      limit: params.limit,
      page: 1,
    });
  };

  const handleSortChange = (field: InventorySortField) => {
    const nextOrder =
      params.sortBy === field
        ? params.sortOrder === "asc"
          ? "desc"
          : "asc"
        : field === "daysInStock" ||
            field === "priceEur" ||
            field === "dateAdded"
          ? "desc"
          : "asc";
    updateUrl({ ...params, sortBy: field, sortOrder: nextOrder, page: 1 });
  };

  const handlePageChange = (page: number) => {
    updateUrl({ ...params, page });
  };

  const handlePageSizeChange = (limit: InventoryPageSize) => {
    updateUrl({ ...params, limit, page: 1 });
  };

  const headerActions = (
    <>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {isFetching && !isPending ? "Updating…" : null}
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={() => refetch()}
        disabled={isFetching}
      >
        <RotateCw
          className={isFetching ? "animate-spin" : undefined}
          aria-hidden
        />
        Refresh
      </Button>
    </>
  );

  return (
    <>
      <PageHeader
        title="Stock"
        description={STOCK_VIEW_META[params.view].description}
        actions={headerActions}
      />

      <div className="space-y-4">
        <StockViewTabs
          views={views}
          active={params.view}
          counts={data?.facets.viewCounts}
          onChange={handleViewChange}
        />

        {stockActions.error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <span className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {stockActions.error.message}
            </span>
            <button
              type="button"
              onClick={stockActions.clearError}
              aria-label="Dismiss error"
              className="rounded-md p-0.5 outline-none hover:bg-destructive/10 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )}

        <InventoryFilters
          searchInput={searchInput}
          onSearchInputChange={setSearchInput}
          params={params}
          facets={data?.facets}
          hasActiveFilters={activeFilters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
        />

        {isPending ? (
          <>
            <span className="sr-only" role="status">
              Loading inventory…
            </span>
            <InventorySkeleton />
          </>
        ) : isForbidden ? (
          <QueryErrorState
            title="Dealership outside your role scope"
            error={error}
            onRetry={handleClearFilters}
          />
        ) : error ? (
          <QueryErrorState
            title="Stock list is unavailable"
            error={error}
            onRetry={() => refetch()}
            isRetrying={isFetching}
          />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={CarFront}
            title={
              activeFilters
                ? "No matching vehicles"
                : params.view === "all"
                  ? "No vehicles in stock"
                  : `No vehicles in “${STOCK_VIEW_META[params.view].label}”`
            }
            description={
              activeFilters
                ? "Try adjusting your search or filter criteria."
                : params.view === "all"
                  ? "The inventory service returned zero in-stock vehicles."
                  : "Nothing currently matches this view."
            }
            action={
              activeFilters ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <InventoryTable
              items={data.items}
              view={params.view}
              sortBy={params.sortBy}
              sortOrder={params.sortOrder}
              onSortChange={handleSortChange}
              actions={rowActions}
            />
            <InventoryPagination
              page={data.page}
              pageSize={params.limit}
              total={data.total}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={cancelTargetId !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTargetId(null);
        }}
        {...CANCEL_CAMPAIGN_CONFIRM}
        onConfirm={() => {
          if (cancelTargetId) stockActions.cancel(cancelTargetId);
        }}
      />
    </>
  );
}
