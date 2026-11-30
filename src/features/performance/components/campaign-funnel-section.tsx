"use client";

import { Info } from "lucide-react";
import { useState } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatEur, formatNumber } from "@/lib/format";
import type { CampaignFunnelMetrics, PerformanceOverview } from "@/types/performance";

type Props = {
  overview: PerformanceOverview;
};

function formatPct(value: number | null): string {
  return value === null ? "N/A" : `${value.toFixed(1)}%`;
}

function formatCostMetric(value: number | null): string {
  return value === null ? "N/A" : formatEur(value);
}

export function CampaignFunnelSection({ overview }: Props) {
  const [scopeFilter, setScopeFilter] = useState<string>("all");

  const selectedFunnel: CampaignFunnelMetrics = (() => {
    if (scopeFilter.startsWith("dealership:")) {
      const id = scopeFilter.slice("dealership:".length);
      return overview.byDealership.find((d) => d.dealershipId === id)?.funnel ?? overview.funnel;
    }
    if (scopeFilter.startsWith("channel:")) {
      const channel = scopeFilter.slice("channel:".length);
      return overview.byChannel.find((c) => c.channel === channel)?.funnel ?? overview.funnel;
    }
    return overview.funnel;
  })();

  const stages = [
    {
      label: "Impressions",
      count: selectedFunnel.impressions,
      sub: "Campaign content displays",
      pct: selectedFunnel.impressions > 0 ? 100 : 0,
    },
    {
      label: "Clicks",
      count: selectedFunnel.clicks,
      sub: "Campaign interactions",
      pct:
        selectedFunnel.impressions > 0
          ? Math.min(100, Math.round((selectedFunnel.clicks / selectedFunnel.impressions) * 100))
          : 0,
    },
    {
      label: "Enquiries",
      count: selectedFunnel.enquiries,
      sub: `${formatNumber(selectedFunnel.convertedEnquiries)} converted · ${formatNumber(selectedFunnel.lostEnquiries)} lost · ${formatNumber(selectedFunnel.pendingEnquiries)} pending`,
      pct:
        selectedFunnel.clicks > 0
          ? Math.min(100, Math.round((selectedFunnel.enquiries / selectedFunnel.clicks) * 100))
          : 0,
    },
    {
      label: "Attributed sales",
      count: selectedFunnel.attributedSales,
      sub: "Vehicle sales linked to campaign enquiries",
      pct:
        selectedFunnel.enquiries > 0
          ? Math.min(
              100,
              Math.round((selectedFunnel.attributedSales / selectedFunnel.enquiries) * 100),
            )
          : 0,
    },
  ];

  const metrics = [
    {
      label: "Click-through rate",
      value: formatPct(selectedFunnel.clickThroughRatePct),
      detail: `${formatNumber(selectedFunnel.clicks)} / ${formatNumber(selectedFunnel.impressions)} impressions`,
    },
    {
      label: "Click-to-enquiry rate",
      value: formatPct(selectedFunnel.clickToEnquiryRatePct),
      detail: `${formatNumber(selectedFunnel.enquiries)} / ${formatNumber(selectedFunnel.clicks)} clicks`,
    },
    {
      label: "Resolved-enquiry conversion",
      value: formatPct(selectedFunnel.resolvedEnquiryConversionPct),
      detail: `${formatNumber(selectedFunnel.convertedEnquiries)} / ${formatNumber(selectedFunnel.resolvedEnquiries)} resolved (pending excluded)`,
    },
    {
      label: "Cost per enquiry",
      value: formatCostMetric(selectedFunnel.costPerEnquiryEur),
      detail: `${formatEur(selectedFunnel.campaignSpendEur)} spend / ${formatNumber(selectedFunnel.enquiries)} enquiries`,
    },
    {
      label: "Cost per attributed sale",
      value: formatCostMetric(selectedFunnel.costPerAttributedSaleEur),
      detail: `${formatEur(selectedFunnel.campaignSpendEur)} spend / ${formatNumber(selectedFunnel.attributedSales)} attributed sales`,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Campaign Funnel</CardTitle>
            <CardDescription>
              Impressions, clicks, enquiries, and attributed sales across active and historical campaigns.
            </CardDescription>
            {overview.summary.campaignsWithoutChannelData > 0 && (
              <p className="mt-1 text-xs text-muted-foreground" role="note">
                {overview.summary.campaignsWithoutChannelData} campaign
                {overview.summary.campaignsWithoutChannelData === 1 ? "" : "s"} started in this session
                {overview.summary.campaignsWithoutChannelData === 1 ? " has" : " have"} no channel data
                yet. Reach is sample data for seeded campaigns only, so their impressions and clicks
                show as 0; their spend is counted.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="funnel-scope-select" className="text-xs font-medium text-muted-foreground">
              Compare
            </label>
            <select
              id="funnel-scope-select"
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">All scoped campaigns</option>
              {overview.byDealership.map((d) => (
                <option key={d.dealershipId} value={`dealership:${d.dealershipId}`}>
                  Dealership: {d.dealershipName}
                </option>
              ))}
              {overview.byChannel.map((c) => (
                <option key={c.channel} value={`channel:${c.channel}`}>
                  Channel: {c.channel}
                </option>
              ))}
            </select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3" aria-label="Funnel stages">
            {stages.map((stage) => (
              <div key={stage.label} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-foreground">{stage.label}</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatNumber(stage.count)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${stage.count > 0 ? Math.max(4, stage.pct) : 0}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">{stage.sub}</p>
              </div>
            ))}
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-lg border bg-muted/25 p-3">
                <dt className="text-xs text-muted-foreground">{m.label}</dt>
                <dd className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                  {m.value}
                </dd>
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{m.detail}</p>
              </div>
            ))}
          </dl>
        </div>

        <div
          role="note"
          className="flex items-start gap-2 rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground"
        >
          <Info className="mt-0.5 size-3.5 shrink-0 text-foreground" aria-hidden />
          <p>
            Demo attribution data. Attribution indicates a linked campaign enquiry and sale; it does
            not establish that marketing alone caused the sale.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
