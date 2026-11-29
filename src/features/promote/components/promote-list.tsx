import { ArrowRight, Ban, Megaphone, RotateCw } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { formatDailyCost, formatDays } from "@/lib/format";
import { getAgeingCategoryLabel } from "@/lib/rules/ageing";
import { cn } from "@/lib/utils";
import type { CampaignStatus, RecommendationStatus } from "@/types/domain";
import type { PromoteItem } from "@/types/promote";

type Props = {
  items: PromoteItem[];
  isMutating: boolean;
  onActivate: (item: PromoteItem) => void;
  onRetry: (campaignId: string) => void;
  onCancel: (campaignId: string) => void;
};

const REC_BADGE: Record<
  RecommendationStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  pending: { label: "Ready to promote", variant: "secondary" },
  activated: { label: "Promoted", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  deferred: { label: "Deferred", variant: "outline" },
};

const CAMPAIGN_BADGE: Record<
  CampaignStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  active: { label: "Active", variant: "default" },
  activation_failed: { label: "Activation failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
  stopped: { label: "Stopped (sold)", variant: "secondary" },
};

export function PromoteList({ items, isMutating, onActivate, onRetry, onCancel }: Props) {
  return (
    <ul className="space-y-3" aria-label="Vehicles eligible to promote">
      {items.map((item) => {
        const recMeta = REC_BADGE[item.recommendationStatus];
        const campaignMeta = item.campaignStatus ? CAMPAIGN_BADGE[item.campaignStatus] : null;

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
                    {item.make} {item.model}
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
                  <Badge variant={recMeta.variant}>{recMeta.label}</Badge>
                  {campaignMeta && (
                    <Badge variant={campaignMeta.variant}>Campaign: {campaignMeta.label}</Badge>
                  )}
                </div>

                <p className="text-xs text-muted-foreground tabular-nums">
                  {item.stockReference} · {item.registration} · {item.dealershipName} · Mfg{" "}
                  {item.manufacturingYear ?? "Unavailable"} · {formatDays(item.daysInStock)} in stock
                </p>

                <p className="text-sm font-medium text-foreground">{item.flagExplanation.headline}</p>
                <p className="text-xs text-muted-foreground">{item.flagExplanation.detail}</p>
                {item.olderModelStatus === "older_model" && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Older Model context:</span>{" "}
                    {item.olderModelExplanation}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2.5 rounded-lg border bg-muted/30 p-3 lg:w-76">
                <div className="space-y-0.5">
                  <p className="text-xs text-muted-foreground">Recommended promotion</p>
                  <p className="text-sm font-medium">{item.recommendedActionLabel}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {item.channel} · {formatDailyCost(item.dailyCostEur)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.campaignStatus === "activation_failed" && item.campaignId ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() => onRetry(item.campaignId!)}
                    >
                      <RotateCw className="size-3.5" aria-hidden />
                      Retry activation
                    </Button>
                  ) : item.campaignStatus === "active" && item.campaignId ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() => onCancel(item.campaignId!)}
                    >
                      <Ban className="size-3.5" aria-hidden />
                      Cancel campaign
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={!item.canActivate || isMutating}
                      onClick={() => onActivate(item)}
                    >
                      <Megaphone className="size-3.5" aria-hidden />
                      Activate promotion
                    </Button>
                  )}

                  <Link
                    href={`/inventory/${item.vehicleId}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    Promotion details
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
