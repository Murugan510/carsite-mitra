import { AlertCircle, CalendarClock, Clock, Flame, Info, ShieldCheck } from "lucide-react";

import { StatCard } from "@/components/shared/stat-card";
import { formatNumber } from "@/lib/format";
import { getRoleLabel } from "@/lib/rules/permissions";
import type { UserRole } from "@/types/domain";
import type { SalesHealthSummary } from "@/types/sales-health";

type Props = {
  summary: SalesHealthSummary;
  role: UserRole;
};

export function SalesHealthSummarySection({ summary, role }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-3.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
          <p>
            <strong className="font-medium text-foreground">Operational recommendations:</strong>{" "}
            Ageing flags and suggested interventions follow the deterministic rules in the brief.
            They identify stock at risk and do not measure or predict campaign performance.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 font-medium text-foreground">
          <ShieldCheck className="size-4" aria-hidden />
          {summary.assignedDealershipNames
            ? `${getRoleLabel(role)} scope: ${summary.assignedDealershipNames.join(", ")}`
            : `${getRoleLabel(role)} scope: All 3 dealerships`}
        </div>
      </div>

      <section aria-label="Sales health summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Requiring attention"
          icon={AlertCircle}
          value={formatNumber(summary.requiringAttentionCount)}
          hint={`Of ${formatNumber(summary.scopedAtRiskCount)} in-stock vehicles aged 60+ days`}
        />
        <StatCard
          label="Older Model (5+ yrs)"
          icon={CalendarClock}
          value={formatNumber(summary.olderModelCount)}
          hint={`${formatNumber(summary.bothSignalsCount)} also flagged for 60+ day stock ageing`}
        />
        <StatCard
          label="60–89 days"
          icon={Clock}
          value={formatNumber(summary.band60to89Count)}
          hint="Social media promotion · €50/day"
        />
        <StatCard
          label="90–119 days"
          icon={Clock}
          value={formatNumber(summary.band90to119Count)}
          hint="Enhanced TikTok promotion · €100/day"
        />
        <StatCard
          label="120+ days"
          icon={Flame}
          value={formatNumber(summary.band120PlusCount)}
          hint="Priority Marketing Intervention · Cost to be determined"
        />
      </section>
    </div>
  );
}
