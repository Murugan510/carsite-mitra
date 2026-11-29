"use client";

import { AlertCircle, CalendarClock, Flame, Megaphone, RotateCw } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDemoRole } from "@/lib/demo-role";
import { formatNumber } from "@/lib/format";
import { getRoleLabel } from "@/lib/rules/permissions";
import type { PromoteItem, PromotePageSize, PromoteQueryParams } from "@/types/promote";

import {
  useActivatePromotionMutation,
  useCancelPromotionCampaignMutation,
  usePromoteQuery,
  useRetryPromotionCampaignMutation,
} from "../hooks/use-promote";
import {
  buildPromoteSearchParams,
  DEFAULT_PROMOTE_CRITERIA,
  hasActivePromoteFilters,
  parsePromoteSearchParams,
  PROMOTE_PAGE_SIZES,
} from "../utils/search-params";
import { PromoteFilters } from "./promote-filters";
import { PromoteList } from "./promote-list";

const SEARCH_DEBOUNCE_MS = 250;

export function PromotePage() {
  const { role } = useDemoRole();
  const router = useRouter();
  const pathname = usePathname();
  const rawSearchParams = useSearchParams();

  const params = useMemo(
    () => parsePromoteSearchParams(new URLSearchParams(rawSearchParams.toString()), role),
    [rawSearchParams, role],
  );

  const [searchInput, setSearchInput] = useState(params.search);
  const [prevUrlSearch, setPrevUrlSearch] = useState(params.search);

  if (prevUrlSearch !== params.search) {
    setPrevUrlSearch(params.search);
    setSearchInput(params.search);
  }

  const updateUrl = (next: Omit<PromoteQueryParams, "role">) => {
    const qs = buildPromoteSearchParams(next).toString();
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
  }, [searchInput, params.search]);

  const { data, error, isPending, isFetching, refetch } = usePromoteQuery(params);
  const activateMutation = useActivatePromotionMutation();
  const retryMutation = useRetryPromotionCampaignMutation();
  const cancelMutation = useCancelPromotionCampaignMutation();

  const isMutating =
    activateMutation.isPending || retryMutation.isPending || cancelMutation.isPending;
  const mutationError = activateMutation.error ?? retryMutation.error ?? cancelMutation.error;

  const resetMutationErrors = () => {
    activateMutation.reset();
    retryMutation.reset();
    cancelMutation.reset();
  };

  const handleActivate = (item: PromoteItem) => {
    resetMutationErrors();
    activateMutation.mutate({
      vehicleId: item.vehicleId,
      recommendationId: item.recommendationId,
      role,
      idempotencyKey: crypto.randomUUID(),
    });
  };

  const handleRetry = (campaignId: string) => {
    resetMutationErrors();
    retryMutation.mutate({ campaignId, role });
  };

  const handleCancel = (campaignId: string) => {
    resetMutationErrors();
    cancelMutation.mutate({ campaignId, role });
  };

  const handleFilterChange = (
    patch: Partial<Omit<PromoteQueryParams, "role" | "page">>,
  ) => {
    updateUrl({ ...params, ...patch, page: 1 });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    updateUrl(DEFAULT_PROMOTE_CRITERIA);
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Promote"
        description={`Promote eligible vehicles across dealerships · Viewing as ${getRoleLabel(role)}.`}
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RotateCw className={isFetching ? "animate-spin" : undefined} aria-hidden />
            Refresh
          </Button>
        }
      />

      {isPending ? (
        <div className="space-y-4" aria-hidden>
          <span className="sr-only" role="status">
            Loading vehicles to promote…
          </span>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : error ? (
        <QueryErrorState
          title="Promote view is unavailable"
          error={error}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      ) : (
        <div className="space-y-6">
          <section
            aria-label="Promote summary"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              label="Vehicles Ready to Promote"
              icon={Megaphone}
              value={formatNumber(data.summary.readyToPromoteCount)}
              hint={`Of ${formatNumber(data.summary.totalEligibleVehicles)} eligible vehicles`}
            />
            <StatCard
              label="Active promotions"
              icon={Flame}
              value={formatNumber(data.summary.activeCampaignsCount)}
              hint="Currently running on eligible stock"
            />
            <StatCard
              label="Failed activations"
              icon={AlertCircle}
              value={formatNumber(data.summary.failedActivationsCount)}
              tone={data.summary.failedActivationsCount > 0 ? "warning" : "default"}
              hint="Available for retry"
            />
            <StatCard
              label="Older Model context"
              icon={CalendarClock}
              value={formatNumber(data.summary.olderModelCount)}
              hint="Eligible vehicles aged 5+ manufacturing years"
            />
          </section>

          <PromoteFilters
            searchInput={searchInput}
            onSearchInputChange={setSearchInput}
            params={params}
            dealerships={data.facets.dealerships}
            channels={data.facets.channels}
            hasActiveFilters={hasActivePromoteFilters(params)}
            onFilterChange={handleFilterChange}
            onClearFilters={handleClearFilters}
          />

          {mutationError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{mutationError.message}</span>
            </div>
          )}

          {data.items.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No vehicles ready for promotion"
              description="Adjust your filters or check back when eligible vehicles cross the 60-day threshold."
              action={
                hasActivePromoteFilters(params) ? (
                  <Button variant="outline" size="sm" onClick={handleClearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <PromoteList
                items={data.items}
                isMutating={isMutating}
                onActivate={handleActivate}
                onRetry={handleRetry}
                onCancel={handleCancel}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Showing page <strong className="text-foreground">{data.page}</strong> of{" "}
                  <strong className="text-foreground">{totalPages}</strong> (
                  {formatNumber(data.total)} total)
                </span>
                <div className="flex items-center gap-2">
                  <label htmlFor="promote-page-size" className="sr-only">
                    Rows per page
                  </label>
                  <select
                    id="promote-page-size"
                    value={data.pageSize}
                    onChange={(e) =>
                      updateUrl({
                        ...params,
                        limit: Number(e.target.value) as PromotePageSize,
                        page: 1,
                      })
                    }
                    className="h-8 rounded-lg border border-input bg-background px-2 text-xs text-foreground"
                  >
                    {PROMOTE_PAGE_SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s} / page
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page <= 1}
                    onClick={() => updateUrl({ ...params, page: data.page - 1 })}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page >= totalPages}
                    onClick={() => updateUrl({ ...params, page: data.page + 1 })}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
