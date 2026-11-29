import { CalendarClock, CheckCircle2, Info, Megaphone, TrendingUp } from "lucide-react";

import { StatCard } from "@/components/shared/stat-card";
import { formatEur, formatNumber } from "@/lib/format";
import type { PerformanceSummary } from "@/types/performance";

type Props = {
  summary: PerformanceSummary;
};

export function PerformanceSummarySection({ summary }: Props) {
  return (
    <div className="space-y-4">
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border bg-muted/30 p-3.5 text-xs text-muted-foreground"
      >
        <Info className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
        <p>
          <strong className="font-medium text-foreground">Sample / demo attribution:</strong>{" "}
          Metrics below are derived from in-memory demo campaigns and vehicle status transitions.
          They illustrate reporting structure only and do not prove causal marketing lift or
          predictive effectiveness.
        </p>
      </div>

      <section aria-label="Overall campaign performance" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active campaigns & spend"
          icon={Megaphone}
          value={formatNumber(summary.activeCampaigns)}
          hint={`${formatEur(summary.activeDailySpendEur)}/day active stated spend · ${formatNumber(summary.completedCampaigns)} completed`}
        />
        <StatCard
          label="Sold after activation"
          icon={CheckCircle2}
          value={formatNumber(summary.soldAfterActivation)}
          hint="Demo attribution: vehicles sold while a campaign was active"
        />
        <StatCard
          label="Observed sale rate"
          icon={TrendingUp}
          value={
            summary.observedSaleRatePct === null ? "N/A" : `${summary.observedSaleRatePct.toFixed(1)}%`
          }
          hint={
            summary.saleRateDenominator > 0
              ? `${formatNumber(summary.soldAfterActivation)} of ${formatNumber(summary.saleRateDenominator)} activated campaigns`
              : "No activated campaigns yet"
          }
        />
        <StatCard
          label="Avg days to sale"
          icon={CalendarClock}
          value={
            summary.averageDaysToSale === null
              ? "Insufficient data"
              : `${summary.averageDaysToSale.toFixed(1)} d`
          }
          hint={
            summary.averageDaysToSale === null
              ? "Requires at least one vehicle sold after activation"
              : "Mean calendar days from activation to sale (demo)"
          }
        />
      </section>
    </div>
  );
}
