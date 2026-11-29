"use client";

import { BarChart3, RotateCw } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { useDemoRole } from "@/lib/demo-role";
import { formatTime } from "@/lib/format";
import { getRoleLabel } from "@/lib/rules/permissions";

import {
  useCampaignPerformanceDetailQuery,
  usePerformanceOverviewQuery,
} from "../hooks/use-performance";
import { CampaignFunnelSection } from "./campaign-funnel-section";
import { CampaignPerformanceList } from "./campaign-performance-list";
import { ChannelPerformanceTable } from "./channel-performance-table";
import { DealershipPerformanceTable } from "./dealership-performance-table";
import { PerformanceSkeleton } from "./performance-skeleton";
import { PerformanceSummarySection } from "./performance-summary";

export function PerformancePage() {
  const { role } = useDemoRole();
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);

  const { data, error, isPending, isFetching, refetch } = usePerformanceOverviewQuery();
  const detailQuery = useCampaignPerformanceDetailQuery(selectedCampaignId);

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
        title="Performance"
        description={`Campaign activity and demo outcome indicators · Viewing as ${getRoleLabel(role)}.`}
        actions={headerActions}
      />

      {isPending ? (
        <>
          <span className="sr-only" role="status">
            Loading performance analytics…
          </span>
          <PerformanceSkeleton />
        </>
      ) : error ? (
        <QueryErrorState
          title="Performance analytics are unavailable"
          error={error}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      ) : data.summary.totalCampaigns === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No campaign data yet"
          description="Activate a campaign from Inventory to start tracking performance indicators."
        />
      ) : (
        <div className="space-y-6">
          <PerformanceSummarySection summary={data.summary} />

          <CampaignFunnelSection overview={data} />

          <div className="grid gap-6 xl:grid-cols-2">
            <div className="min-w-0">
              <DealershipPerformanceTable rows={data.byDealership} />
            </div>
            <div className="min-w-0">
              <ChannelPerformanceTable rows={data.byChannel} />
            </div>
          </div>

          <CampaignPerformanceList
            campaigns={data.campaigns}
            selectedCampaignId={selectedCampaignId}
            detail={detailQuery.data}
            isDetailPending={detailQuery.isPending}
            detailError={detailQuery.error}
            onSelectCampaign={(id) =>
              setSelectedCampaignId((prev) => (prev === id ? null : id))
            }
            onCloseDetail={() => setSelectedCampaignId(null)}
            onRetryDetail={() => detailQuery.refetch()}
          />
        </div>
      )}
    </>
  );
}
