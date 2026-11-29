import { AlertCircle, Clock, Flame, Info, ShieldCheck } from "lucide-react";

import { StatCard } from "@/components/shared/stat-card";
import { formatDailyCost, formatNumber } from "@/lib/format";
import { getAgeingRuleByCategory } from "@/lib/rules/ageing";
import { getRoleLabel } from "@/lib/rules/permissions";
import type { AgeingCategory, UserRole } from "@/types/domain";
import type { SalesHealthSummary } from "@/types/sales-health";

type Props = {
  summary: SalesHealthSummary;
  role: UserRole;
};

/** Hint text comes from the central rule config so costs are never duplicated in UI. */
function bandHint(category: AgeingCategory): string {
  const rule = getAgeingRuleByCategory(category);
  return `${rule.actionLabel} · ${formatDailyCost(rule.dailyCostEur)}`;
}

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

      <section aria-label="Risk summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Requiring attention"
          icon={AlertCircle}
          value={formatNumber(summary.requiringAttentionCount)}
          hint={`Awaiting a decision, of ${formatNumber(summary.scopedAtRiskCount)} in-stock vehicles aged 60+ days`}
        />
        <StatCard
          label="60–89 days"
          icon={Clock}
          value={formatNumber(summary.band60to89Count)}
          hint={bandHint("60-89")}
        />
        <StatCard
          label="90–119 days"
          icon={Clock}
          value={formatNumber(summary.band90to119Count)}
          hint={bandHint("90-119")}
        />
        <StatCard
          label="120+ days"
          icon={Flame}
          value={formatNumber(summary.band120PlusCount)}
          hint={bandHint("120+")}
        />
      </section>
    </div>
  );
}
