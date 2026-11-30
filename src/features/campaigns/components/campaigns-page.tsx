"use client";

import { AlertCircle, Megaphone, RotateCw, ShieldAlert } from "lucide-react";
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
  canRetryOrCancelCampaign,
  getRoleLabel,
  isDealershipInScope,
} from "@/lib/rules/permissions";
import type {
  CampaignPageSize,
  CampaignQueryParams,
  CampaignSortField,
} from "@/types/campaigns";

import {
  useCampaignDetailQuery,
  useCampaignsQuery,
  useCancelCampaignFromListMutation,
  useRetryCampaignFromListMutation,
} from "../hooks/use-campaigns";
import {
  buildCampaignSearchParams,
  DEFAULT_CAMPAIGN_PARAMS,
  hasActiveCampaignFilters,
  parseCampaignSearchParams,
} from "../utils/search-params";
import { CampaignDetailSheet } from "./campaign-detail-sheet";
import { CampaignFilters } from "./campaign-filters";
import { CampaignPagination } from "./campaign-pagination";
import { CampaignSummaryStats } from "./campaign-summary-stats";
import { CampaignTable } from "./campaign-table";
import { CampaignsSkeleton } from "./campaigns-skeleton";

const SEARCH_DEBOUNCE_MS = 250;

export function CampaignsPage() {
  const { role } = useDemoRole();
  const router = useRouter();
  const pathname = usePathname();
  const rawSearchParams = useSearchParams();

  const params = useMemo(
    () =>
      parseCampaignSearchParams(
        new URLSearchParams(rawSearchParams.toString()),
        role,
      ),
    [rawSearchParams, role],
  );

  const [searchInput, setSearchInput] = useState(params.search);
  const [prevUrlSearch, setPrevUrlSearch] = useState(params.search);
  // The drawer keeps the last campaign id while it animates closed, so its content doesn't flash.
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    null,
  );
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  // Cancel is irreversible, so every Cancel button asks first.
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  if (prevUrlSearch !== params.search) {
    setPrevUrlSearch(params.search);
    setSearchInput(params.search);
  }

  const updateUrl = (next: CampaignQueryParams) => {
    const qs = buildCampaignSearchParams(next).toString();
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
    useCampaignsQuery(params);
  const detailQuery = useCampaignDetailQuery(selectedCampaignId);

  const retryMutation = useRetryCampaignFromListMutation();
  const cancelMutation = useCancelCampaignFromListMutation();

  // A role switch starts fresh: no errors or open drawer from the previous role.
  const [drawerRole, setDrawerRole] = useState(role);
  if (drawerRole !== role) {
    setDrawerRole(role);
    setIsDetailOpen(false);
  }
  useEffect(() => {
    retryMutation.reset();
    cancelMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  const isMutating = retryMutation.isPending || cancelMutation.isPending;
  // One banner for the latest action only: clear the other mutation's old error first.
  const retryCampaign = (campaignId: string) => {
    cancelMutation.reset();
    retryMutation.mutate({ campaignId, role });
  };
  const cancelCampaign = (campaignId: string) => {
    retryMutation.reset();
    cancelMutation.mutate({ campaignId, role });
  };
  const requestCancel = (campaignId: string) => setCancelTargetId(campaignId);
  const mutationError = retryMutation.error ?? cancelMutation.error ?? null;
  const activeFilters = hasActiveCampaignFilters(params);
  const isForbidden = error instanceof MockApiError && error.status === 403;
  const canManage = canRetryOrCancelCampaign(role);

  const handleFilterChange = (
    patch: Partial<
      Pick<CampaignQueryParams, "dealershipId" | "status" | "channel">
    >,
  ) => {
    updateUrl({ ...params, ...patch, page: 1 });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    updateUrl({
      ...DEFAULT_CAMPAIGN_PARAMS,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
      limit: params.limit,
      page: 1,
    });
  };

  const handleSortChange = (field: CampaignSortField) => {
    const nextOrder =
      params.sortBy === field
        ? params.sortOrder === "asc"
          ? "desc"
          : "asc"
        : "desc";
    updateUrl({ ...params, sortBy: field, sortOrder: nextOrder, page: 1 });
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
        title="Campaigns"
        description="Active, failed and ended (cancelled, sold or upgraded) promotional campaigns in your dealerships. Open Details for a campaign's outcome and history."
        actions={headerActions}
      />

      {isPending ? (
        <>
          <span className="sr-only" role="status">
            Loading campaigns…
          </span>
          <CampaignsSkeleton />
        </>
      ) : isForbidden ? (
        <QueryErrorState
          title="Dealership outside your role scope"
          error={error}
          onRetry={handleClearFilters}
        />
      ) : error ? (
        <QueryErrorState
          title="Campaigns are unavailable"
          error={error}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      ) : (
        <div className="space-y-6">
          <CampaignSummaryStats summary={data.summary} />

          {!canManage && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border bg-muted/40 p-3 text-xs text-muted-foreground"
            >
              <ShieldAlert
                className="mt-0.5 size-4 shrink-0 text-foreground"
                aria-hidden
              />
              <span>
                Signed in as{" "}
                <strong className="text-foreground">
                  {getRoleLabel(role)}
                </strong>
                . Retry and cancel actions are restricted to Dealer Admin and
                Marketing Manager.
              </span>
            </div>
          )}

          {mutationError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{mutationError.message}</span>
            </div>
          )}

          <CampaignFilters
            searchInput={searchInput}
            onSearchInputChange={setSearchInput}
            params={params}
            facets={data.facets}
            hasActiveFilters={activeFilters}
            onFilterChange={handleFilterChange}
            onClearFilters={handleClearFilters}
          />

          {data.items.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title={
                activeFilters ? "No matching campaigns" : "No campaigns found"
              }
              description={
                activeFilters
                  ? "Try adjusting your search or filter criteria."
                  : "Activate a recommendation from a vehicle detail page to start a campaign."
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
            <div className="space-y-4">
              <CampaignTable
                items={data.items}
                selectedCampaignId={isDetailOpen ? selectedCampaignId : null}
                sortBy={params.sortBy}
                sortOrder={params.sortOrder}
                role={role}
                isMutating={isMutating}
                onSortChange={handleSortChange}
                onSelectCampaign={(id) => {
                  setSelectedCampaignId(id);
                  setIsDetailOpen(true);
                }}
                onRetry={retryCampaign}
                onCancel={requestCancel}
              />
              <CampaignPagination
                page={data.page}
                pageSize={params.limit}
                total={data.total}
                onPageChange={(page) => updateUrl({ ...params, page })}
                onPageSizeChange={(limit: CampaignPageSize) =>
                  updateUrl({ ...params, limit, page: 1 })
                }
              />
            </div>
          )}
        </div>
      )}

      <CampaignDetailSheet
        open={isDetailOpen && selectedCampaignId !== null}
        onOpenChange={setIsDetailOpen}
        detail={detailQuery.data}
        isPending={detailQuery.isPending}
        error={detailQuery.error}
        role={role}
        isMutating={isMutating}
        onRetryQuery={() => detailQuery.refetch()}
        onRetryCampaign={retryCampaign}
        onCancelCampaign={requestCancel}
      />

      <ConfirmDialog
        open={cancelTargetId !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTargetId(null);
        }}
        {...CANCEL_CAMPAIGN_CONFIRM}
        onConfirm={() => {
          if (cancelTargetId) cancelCampaign(cancelTargetId);
        }}
      />
    </>
  );
}
