"use client";

import { ArrowRight, BarChart3, RotateCw } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { useDemoRole } from "@/lib/demo-role";
import { formatTime } from "@/lib/format";
import { canAccessModule, getRoleLabel } from "@/lib/rules/permissions";

import { usePerformanceOverviewQuery } from "../hooks/use-performance";
import { CampaignFunnelSection } from "./campaign-funnel-section";
import { ChannelPerformanceTable } from "./channel-performance-table";
import { DealershipPerformanceTable } from "./dealership-performance-table";
import { PerformanceSkeleton } from "./performance-skeleton";
import { PerformanceSummarySection } from "./performance-summary";

/**
 * Insights = aggregate outcome indicators only (summary, funnel, by dealership, by channel).
 * The per-campaign list and each campaign's outcome live in Campaigns, so the same
 * campaign list is not shown twice.
 */
export function PerformancePage() {
  const { role } = useDemoRole();
  const { data, error, isPending, isFetching, refetch } = usePerformanceOverviewQuery();

  const headerActions = (
    <>
      <p className="text-xs text-muted-foreground" aria-live="polite">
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
        title="Insights"
        description={`Aggregate campaign outcomes (sample data) · Viewing as ${getRoleLabel(role)}.`}
        actions={headerActions}
      />

      {isPending ? (
        <>
          <span className="sr-only" role="status">
            Loading insights…
          </span>
          <PerformanceSkeleton />
        </>
      ) : error ? (
        <QueryErrorState
          title="Insights are unavailable"
          error={error}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      ) : data.summary.totalCampaigns === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No campaign data yet"
          description="Activate a campaign from Stock (Ready to promote) or a vehicle’s page to start tracking indicators."
        />
      ) : (
        <div className="space-y-6">
          <PerformanceSummarySection summary={data.summary} />

          <CampaignFunnelSection overview={data} />

          {/* Full width: both tables have seven columns and scroll when squeezed side by side. */}
          <div className="grid gap-6">
            <div className="min-w-0">
              <DealershipPerformanceTable rows={data.byDealership} />
            </div>
            <div className="min-w-0">
              <ChannelPerformanceTable rows={data.byChannel} />
            </div>
          </div>

          {canAccessModule(role, "/campaigns") && (
            <p className="text-sm text-muted-foreground">
              Looking for a single campaign?{" "}
              <Link
                href="/campaigns"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Open Campaigns
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>{" "}
              for each campaign’s history and outcome.
            </p>
          )}
        </div>
      )}
    </>
  );
}
