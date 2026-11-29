"use client";

import { CarFront, RotateCw } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { useDemoRole } from "@/lib/demo-role";
import { MockApiError } from "@/lib/mock-api";
import { isDealershipInScope } from "@/lib/rules/permissions";
import type { InventoryPageSize, InventoryQueryParams, InventorySortField } from "@/types/inventory";

import { useInventoryQuery } from "../hooks/use-inventory-query";
import {
  buildInventorySearchParams,
  DEFAULT_INVENTORY_PARAMS,
  hasActiveInventoryFilters,
  parseInventorySearchParams,
} from "../utils/search-params";
import { InventoryFilters } from "./inventory-filters";
import { InventoryPagination } from "./inventory-pagination";
import { InventorySkeleton } from "./inventory-skeleton";
import { InventoryTable } from "./inventory-table";

const SEARCH_DEBOUNCE_MS = 250;

export function InventoryPage() {
  const { role } = useDemoRole();
  const router = useRouter();
  const pathname = usePathname();
  const rawSearchParams = useSearchParams();

  const params = useMemo(
    () => parseInventorySearchParams(new URLSearchParams(rawSearchParams.toString()), role),
    [rawSearchParams, role],
  );

  const [searchInput, setSearchInput] = useState(params.search);
  const [prevUrlSearch, setPrevUrlSearch] = useState(params.search);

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
    if (params.dealershipId && !isDealershipInScope(role, params.dealershipId)) {
      updateUrl({ ...params, dealershipId: undefined, page: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, params.dealershipId]);

  const { data, error, isPending, isFetching, refetch } = useInventoryQuery(params);

  const activeFilters = hasActiveInventoryFilters(params);
  const isForbidden = error instanceof MockApiError && error.status === 403;

  const handleFilterChange = (
    patch: Partial<
      Pick<InventoryQueryParams, "dealershipId" | "status" | "ageingCategory" | "olderModel" | "make">
    >,
  ) => {
    updateUrl({ ...params, ...patch, page: 1 });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    updateUrl({
      ...DEFAULT_INVENTORY_PARAMS,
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
        : field === "daysInStock" || field === "priceEur" || field === "dateAdded"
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
      <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
        <RotateCw className={isFetching ? "animate-spin" : undefined} aria-hidden />
        Refresh
      </Button>
    </>
  );

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Search, filter and sort vehicles across HSR Layout, Whitefield and Indiranagar."
        actions={headerActions}
      />

      <div className="space-y-4">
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
            title="Inventory is unavailable"
            error={error}
            onRetry={() => refetch()}
            isRetrying={isFetching}
          />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={CarFront}
            title={activeFilters ? "No matching vehicles" : "No vehicles in inventory"}
            description={
              activeFilters
                ? "Try adjusting your search or filter criteria."
                : "The inventory service returned zero vehicles."
            }
            action={
              activeFilters ? (
                <Button variant="outline" size="sm" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <InventoryTable
              items={data.items}
              sortBy={params.sortBy}
              sortOrder={params.sortOrder}
              onSortChange={handleSortChange}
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
    </>
  );
}
