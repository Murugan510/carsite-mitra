import { ArrowRight, Megaphone } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDailyCost, formatDate, formatDays, formatNumber } from "@/lib/format";
import type { ActiveCampaignItem } from "@/types/dashboard";

type Props = {
  items: ActiveCampaignItem[];
  total: number;
  /** Hide the module link for roles that cannot open Campaigns. */
  showCampaignsLink?: boolean;
};

export function ActiveCampaigns({ items, total, showCampaignsLink = true }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Active campaigns</CardTitle>
        <CardDescription>
          {total > items.length
            ? `Latest ${items.length} of ${formatNumber(total)} active campaigns.`
            : "Campaigns currently running, most recent first."}
        </CardDescription>
        {showCampaignsLink && (
        <CardAction>
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-primary transition-colors hover:text-primary/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            View campaigns
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState icon={Megaphone} title="No active campaigns" />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((c) => (
              <li
                key={c.campaignId}
                className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background/50 p-3.5 transition-colors hover:bg-muted/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/inventory/${c.vehicleId}`}
                      className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {c.make} {c.model}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <span className="font-mono text-[11px]">{c.stockReference}</span> · {c.dealershipName}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                    {formatDailyCost(c.dailyCostEur)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                  <Badge variant="secondary" className="font-medium">
                    {c.campaignLabel}
                  </Badge>
                  <div className="flex items-center gap-2 text-muted-foreground tabular-nums">
                    <span>{formatDays(c.daysInStock)} in stock</span>
                    <span aria-hidden>·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-healthy" aria-hidden />
                      <span>since {formatDate(c.activatedAt)}</span>
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
