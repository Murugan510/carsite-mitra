"use client";

import { CarFront, RotateCw } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { useDemoRole } from "@/lib/demo-role";
import { formatTime } from "@/lib/format";
import { canAccessModule } from "@/lib/rules/permissions";

import { useDashboardOverview } from "../hooks/use-dashboard-overview";
import { ActiveCampaigns } from "./active-campaigns";
import { AgeingDistribution } from "./ageing-distribution";
import { AttentionQueue } from "./attention-queue";
import { DashboardSkeleton } from "./dashboard-skeleton";
import { DealershipBreakdown } from "./dealership-breakdown";
import { OverviewStats } from "./overview-stats";

export function DashboardPage() {
  const { data, error, isPending, isFetching, refetch } = useDashboardOverview();
  const { role } = useDemoRole();

  const refreshAction = (
    <>
      <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
        {isFetching ? "Refreshing…" : data ? `Updated ${formatTime(data.generatedAt)}` : null}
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
        title="Dashboard"
        description="Stock health for the dealerships in your role’s scope."
        actions={refreshAction}
      />

      {isPending ? (
        <>
          <span className="sr-only" role="status">Loading overview…</span>
          <DashboardSkeleton />
        </>
      ) : error ? (
        <QueryErrorState
          title="Dashboard data is unavailable"
          error={error}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      ) : data.totals.inStock === 0 ? (
        <EmptyState
          icon={CarFront}
          title="No vehicles in stock"
          description="The inventory service returned zero in-stock vehicles."
        />
      ) : (
        <div className="space-y-6">
          <OverviewStats totals={data.totals} />
          <div className="grid gap-6 2xl:grid-cols-5">
            <div className="2xl:col-span-2">
              <AgeingDistribution buckets={data.ageing} total={data.totals.inStock} />
            </div>
            <div className="min-w-0 2xl:col-span-3">
              <AttentionQueue
                items={data.attentionQueue}
                total={data.totals.requiringAttention}
                reservedBlockedCount={data.totals.reservedBlockedCount}
                // The attention queue is a subset of "Ready to promote" for every role.
                stockHref="/inventory?view=ready"
              />
            </div>
          </div>
          <DealershipBreakdown dealerships={data.dealerships} buckets={data.ageing} />
          <ActiveCampaigns
            items={data.activeCampaigns}
            total={data.totals.activeCampaigns}
            showCampaignsLink={canAccessModule(role, "/campaigns")}
          />
        </div>
      )}
    </>
  );
}
