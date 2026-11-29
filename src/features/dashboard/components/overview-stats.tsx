import { AlertCircle, CalendarClock, CarFront, Megaphone } from "lucide-react";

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
        hint={`${formatNumber(totals.available)} available · ${formatNumber(totals.reserved)} reserved`}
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
        hint="60+ days in stock with no active campaign"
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
                <span className="font-medium text-destructive">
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
