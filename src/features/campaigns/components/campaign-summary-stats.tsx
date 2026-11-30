import { AlertCircle, Ban, Layers, Megaphone } from "lucide-react";

import { StatCard } from "@/components/shared/stat-card";
import { formatEur, formatNumber } from "@/lib/format";
import type { CampaignSummary } from "@/types/campaigns";

type Props = {
  summary: CampaignSummary;
};

export function CampaignSummaryStats({ summary }: Props) {
  return (
    <section aria-label="Campaign summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Active campaigns"
        icon={Megaphone}
        value={formatNumber(summary.active)}
        hint={`${formatEur(summary.activeDailySpendEur)}/day combined stated cost`}
      />
      <StatCard
        label="Failed activations"
        icon={AlertCircle}
        value={formatNumber(summary.activationFailed)}
        hint="Requires retry or review"
      />
      <StatCard
        label="Ended"
        icon={Ban}
        value={formatNumber(summary.cancelled + summary.stopped + summary.upgraded)}
        hint={`${formatNumber(summary.cancelled)} cancelled · ${formatNumber(summary.stopped)} sold · ${formatNumber(summary.upgraded)} upgraded`}
      />
      <StatCard
        label="Total campaigns"
        icon={Layers}
        value={formatNumber(summary.total)}
        hint="Across all statuses and locations"
      />
    </section>
  );
}
