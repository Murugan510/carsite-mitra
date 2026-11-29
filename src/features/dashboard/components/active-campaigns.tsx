import { ArrowRight, Megaphone } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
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
};

export function ActiveCampaigns({ items, total }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Active campaigns</CardTitle>
        <CardDescription>
          {total > items.length
            ? `Latest ${items.length} of ${formatNumber(total)} active campaigns.`
            : "Campaigns currently running, most recent first."}
        </CardDescription>
        <CardAction>
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            View campaigns
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState icon={Megaphone} title="No active campaigns" />
        ) : (
          <ul className="divide-y">
            {items.map((c) => (
              <li key={c.campaignId} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <Link
                    href={`/inventory/${c.vehicleId}`}
                    className="block truncate text-sm font-medium hover:text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {c.make} {c.model}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {c.stockReference} · {c.dealershipName} · {formatDays(c.daysInStock)} in stock
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.campaignLabel} · since {formatDate(c.activatedAt)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-medium tabular-nums">
                  {formatDailyCost(c.dailyCostEur)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
