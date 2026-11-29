import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { formatDailyCost, formatDays, formatEur } from "@/lib/format";
import { getAgeingActionDescription, getAgeingCategoryLabel } from "@/lib/rules/ageing";
import { cn } from "@/lib/utils";
import type { RecommendationStatus } from "@/types/domain";
import type { SalesHealthItem } from "@/types/sales-health";

type Props = {
  items: SalesHealthItem[];
};

const REC_BADGE: Record<
  RecommendationStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  pending: { label: "Pending review", variant: "secondary" },
  activated: { label: "Activated", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  deferred: { label: "Deferred", variant: "outline" },
};

export function SalesHealthList({ items }: Props) {
  return (
    <ul className="space-y-3" aria-label="Vehicles in Sales Health queue">
      {items.map((item) => {
        const recMeta = item.recommendationStatus ? REC_BADGE[item.recommendationStatus] : null;
        return (
          <li
            key={item.vehicleId}
            className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/20"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn("size-2.5 rounded-full", AGEING_BG_CLASS[item.ageingCategory])}
                    aria-hidden
                  />
                  <Link
                    href={`/inventory/${item.vehicleId}`}
                    className="text-base font-semibold hover:text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {item.year} {item.make} {item.model}
                  </Link>
                  <Badge variant="outline">{getAgeingCategoryLabel(item.ageingCategory)}</Badge>
                  {item.olderModelStatus === "older_model" && (
                    <Badge
                      variant="outline"
                      className="border-warning/40 bg-warning/10 text-warning-foreground"
                    >
                      Older Model
                    </Badge>
                  )}
                  {item.olderModelStatus === "older_model" && item.requiresAttention && (
                    <Badge variant="secondary">Both signals</Badge>
                  )}
                  {item.status === "reserved" && <Badge variant="secondary">Reserved</Badge>}
                  {recMeta && <Badge variant={recMeta.variant}>{recMeta.label}</Badge>}
                </div>

                <p className="text-xs text-muted-foreground tabular-nums">
                  {item.stockReference} · {item.dealershipName} · {formatEur(item.priceEur)} ·{" "}
                  {formatDays(item.daysInStock)} in stock
                </p>

                <p className="text-sm font-medium text-foreground">{item.flagExplanation.headline}</p>
                <p className="text-xs text-muted-foreground">{item.flagExplanation.detail}</p>
                {item.olderModelStatus === "older_model" && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Older Model signal:</span>{" "}
                    {item.olderModelExplanation}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2 rounded-lg border bg-muted/30 p-3 lg:w-72">
                <div className="space-y-0.5">
                  <p className="text-xs text-muted-foreground">Recommended next action</p>
                  <p className="text-sm font-medium">{item.recommendedActionLabel}</p>
                  <p
                    className={cn(
                      "text-xs tabular-nums",
                      item.dailyCostEur === null
                        ? "italic text-muted-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {item.channel} · {formatDailyCost(item.dailyCostEur)}
                  </p>
                  {getAgeingActionDescription(item.ageingCategory) && (
                    <p className="pt-1 text-xs text-muted-foreground">
                      {getAgeingActionDescription(item.ageingCategory)}
                    </p>
                  )}
                </div>

                <Link
                  href={`/inventory/${item.vehicleId}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Review &amp; decide
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
