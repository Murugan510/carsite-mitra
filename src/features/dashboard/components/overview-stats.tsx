import { AlertCircle, AlertTriangle, CalendarClock, CarFront, Megaphone } from "lucide-react";
import Link from "next/link";

import { StatCard } from "@/components/shared/stat-card";
import { formatEur, formatNumber } from "@/lib/format";
import type { DashboardOverview } from "@/types/dashboard";

type Props = {
  totals: DashboardOverview["totals"];
};

export function OverviewStats({ totals }: Props) {
  return (
    <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Vehicles in stock"
        icon={CarFront}
        value={formatNumber(totals.inStock)}
        hint={
          <>
            {formatNumber(totals.available)} available · {formatNumber(totals.reserved)} reserved
            {" · "}
            <Link
              href="/inventory?olderModel=older_model"
              className="font-medium text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {formatNumber(totals.olderModelCount)} older model (5+ yrs)
            </Link>
          </>
        }
      />
      <StatCard
        label="Average days in stock"
        icon={CalendarClock}
        value={totals.averageDaysInStock.toFixed(1)}
        hint="Mean calendar days since added, across in-stock vehicles"
      />
      <StatCard
        label="Requiring attention"
        icon={AlertCircle}
        value={formatNumber(totals.requiringAttention)}
        hint={
          <>
            60+ days available with no active campaign
            {totals.reservedBlockedCount > 0 && (
              <>
                {" · "}
                <span>{formatNumber(totals.reservedBlockedCount)} reserved (blocked)</span>
              </>
            )}
          </>
        }
        tone={totals.requiringAttention > 0 ? "warning" : "default"}
      />
      <StatCard
        label="Active campaigns"
        icon={Megaphone}
        value={formatNumber(totals.activeCampaigns)}
        hint={
          <>
            {formatEur(totals.activeCampaignDailySpendEur)}/day combined stated cost
            {totals.failedActivations > 0 && (
              <>
                {" · "}
                <span className="inline-flex items-center gap-1 font-medium text-critical-foreground">
                  <AlertTriangle className="size-3 shrink-0" aria-hidden />
                  {totals.failedActivations} failed activation{totals.failedActivations === 1 ? "" : "s"}
                </span>
              </>
            )}
          </>
        }
      />
    </section>
  );
}
