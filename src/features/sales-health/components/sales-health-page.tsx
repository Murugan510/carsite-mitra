"use client";

import { CheckCircle2, RotateCw } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { useDemoRole } from "@/lib/demo-role";
import { MockApiError } from "@/lib/mock-api";
import { isDealershipInScope } from "@/lib/rules/permissions";
import type { SalesHealthPageSize, SalesHealthQueryParams } from "@/types/sales-health";

import { useSalesHealthQuery } from "../hooks/use-sales-health";
import {
  buildSalesHealthSearchParams,
  DEFAULT_SALES_HEALTH_CRITERIA,
  hasActiveSalesHealthFilters,
  parseSalesHealthSearchParams,
} from "../utils/search-params";
import { SalesHealthFilters } from "./sales-health-filters";
import { SalesHealthList } from "./sales-health-list";
import { SalesHealthPagination } from "./sales-health-pagination";
import { SalesHealthSkeleton } from "./sales-health-skeleton";
import { SalesHealthSummarySection } from "./sales-health-summary";

const SEARCH_DEBOUNCE_MS = 250;

export function SalesHealthPage() {
  const { role } = useDemoRole();
  const router = useRouter();
  const pathname = usePathname();
  const rawSearchParams = useSearchParams();

  const params = useMemo(
    () => parseSalesHealthSearchParams(new URLSearchParams(rawSearchParams.toString()), role),
    [rawSearchParams, role],
  );

  const [searchInput, setSearchInput] = useState(params.search);
  const [prevUrlSearch, setPrevUrlSearch] = useState(params.search);

  if (prevUrlSearch !== params.search) {
    setPrevUrlSearch(params.search);
    setSearchInput(params.search);
  }

  const updateUrl = (next: Omit<SalesHealthQueryParams, "role">) => {
    const qs = buildSalesHealthSearchParams(next).toString();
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

  // If user switches to Sales Manager while viewing an unassigned dealership filter,
  // reset dealershipId to undefined so they land cleanly in their assigned scope.
  useEffect(() => {
    if (params.dealershipId && !isDealershipInScope(role, params.dealershipId)) {
      updateUrl({ ...params, dealershipId: undefined, page: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, params.dealershipId]);

  const { data, error, isPending, isFetching, refetch } = useSalesHealthQuery(params);

  const activeFilters = hasActiveSalesHealthFilters(params);
  const isForbidden = error instanceof MockApiError && error.status === 403;

  const handleFilterChange = (
    patch: Partial<
      Pick<
        SalesHealthQueryParams,
        "dealershipId" | "ageingCategory" | "olderModel" | "status" | "recommendationStatus"
      >
    >,
  ) => {
    updateUrl({ ...params, ...patch, page: 1 });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    updateUrl({
      ...DEFAULT_SALES_HEALTH_CRITERIA,
      limit: params.limit,
      page: 1,
    });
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
        title="Sales Health"
        description="Ageing risk explanations and recommended next actions for vehicles aged 60+ days."
        actions={headerActions}
      />

      {isPending ? (
        <>
          <span className="sr-only" role="status">
            Loading sales health…
          </span>
          <SalesHealthSkeleton />
        </>
      ) : isForbidden ? (
        <QueryErrorState
          title="Dealership outside your role scope"
          error={error}
          onRetry={handleClearFilters}
        />
      ) : error ? (
        <QueryErrorState
          title="Sales Health is unavailable"
          error={error}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      ) : (
        <div className="space-y-6">
          <SalesHealthSummarySection summary={data.summary} role={role} />

          <SalesHealthFilters
            searchInput={searchInput}
            onSearchInputChange={setSearchInput}
            params={params}
            dealerships={data.facets.dealerships}
            hasActiveFilters={activeFilters}
            onFilterChange={handleFilterChange}
            onClearFilters={handleClearFilters}
          />

          {data.items.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title={activeFilters ? "No matching vehicles" : "No vehicles aged 60+ days in scope"}
              description={
                activeFilters
                  ? "Try adjusting your search or filter criteria."
                  : "All in-stock vehicles in your assigned scope are under the 60-day threshold."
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
            <div className="space-y-4">
              <SalesHealthList items={data.items} />
              <SalesHealthPagination
                page={data.page}
                pageSize={params.limit}
                total={data.total}
                onPageChange={(page) => updateUrl({ ...params, page })}
                onPageSizeChange={(limit: SalesHealthPageSize) =>
                  updateUrl({ ...params, limit, page: 1 })
                }
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
