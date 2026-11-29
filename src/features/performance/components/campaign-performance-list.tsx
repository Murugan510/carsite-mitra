import { X } from "lucide-react";
import Link from "next/link";

import { QueryErrorState } from "@/components/shared/query-error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCampaignDuration, formatDailyCost, formatDate, formatEur, formatNumber, formatTime } from "@/lib/format";
import type { CampaignHistoryRecord, CampaignStatus } from "@/types/domain";
import type { CampaignPerformanceDetail, CampaignPerformanceItem } from "@/types/performance";

type Props = {
  campaigns: CampaignPerformanceItem[];
  selectedCampaignId: string | null;
  detail?: CampaignPerformanceDetail;
  isDetailPending: boolean;
  detailError: Error | null;
  onSelectCampaign: (campaignId: string) => void;
  onCloseDetail: () => void;
  onRetryDetail: () => void;
};

const STATUS_BADGE: Record<
  CampaignStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  active: { label: "Active", variant: "default" },
  activation_failed: { label: "Failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
  stopped: { label: "Stopped (sold)", variant: "secondary" },
};

const HISTORY_LABEL: Record<CampaignHistoryRecord["type"], string> = {
  activation_requested: "Activation requested",
  activated: "Campaign activated",
  activation_failed: "Activation failed",
  cancelled: "Campaign cancelled",
  stopped: "Campaign stopped",
};

export function CampaignPerformanceList({
  campaigns,
  selectedCampaignId,
  detail,
  isDetailPending,
  detailError,
  onSelectCampaign,
  onCloseDetail,
  onRetryDetail,
}: Props) {
  return (
    <div className="space-y-6">
      {selectedCampaignId && (
        <Card>
          <CardHeader>
            <CardTitle>Campaign performance detail &amp; timeline</CardTitle>
            <CardDescription>
              {detail
                ? `${detail.item.campaignId.toUpperCase()} · ${detail.item.make} ${detail.item.model} (${detail.item.stockReference})`
                : "Loading campaign timeline…"}
            </CardDescription>
            <CardAction>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={onCloseDetail}
                aria-label="Close campaign performance detail"
              >
                <X className="size-4" aria-hidden />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {isDetailPending ? (
              <Skeleton className="h-32 w-full rounded-lg" />
            ) : detailError ? (
              <QueryErrorState
                title="Campaign performance detail unavailable"
                error={detailError}
                onRetry={onRetryDetail}
              />
            ) : !detail ? null : (
              <div className="space-y-4">
                <dl className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">Channel</dt>
                    <dd className="font-medium text-foreground">{detail.item.channel}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Stated cost</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatDailyCost(detail.item.dailyCostEur)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Days active</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatCampaignDuration(detail.item.daysActive)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Outcome</dt>
                    <dd className="font-medium text-foreground">
                      {detail.item.soldAfterActivation
                        ? `Sold (${detail.item.daysToSale === 0 ? "<1d" : `${detail.item.daysToSale ?? 0}d`} after activation)`
                        : STATUS_BADGE[detail.item.status].label}
                    </dd>
                  </div>
                </dl>

                <dl className="grid gap-3 rounded-lg border bg-background p-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">Spend</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatEur(detail.item.funnel.campaignSpendEur)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Impressions / Clicks</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatNumber(detail.item.funnel.impressions)} /{" "}
                      {formatNumber(detail.item.funnel.clicks)} (
                      {detail.item.funnel.clickThroughRatePct === null
                        ? "N/A"
                        : `${detail.item.funnel.clickThroughRatePct.toFixed(1)}%`}
                      )
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Enquiries (C / L / P)</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatNumber(detail.item.funnel.enquiries)} (
                      {formatNumber(detail.item.funnel.convertedEnquiries)} /{" "}
                      {formatNumber(detail.item.funnel.lostEnquiries)} /{" "}
                      {formatNumber(detail.item.funnel.pendingEnquiries)})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Attributed sales &amp; cost</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatNumber(detail.item.funnel.attributedSales)} · CPE{" "}
                      {detail.item.funnel.costPerEnquiryEur === null
                        ? "N/A"
                        : formatEur(detail.item.funnel.costPerEnquiryEur)}{" "}
                      · CPS{" "}
                      {detail.item.funnel.costPerAttributedSaleEur === null
                        ? "N/A"
                        : formatEur(detail.item.funnel.costPerAttributedSaleEur)}
                    </dd>
                  </div>
                </dl>

                <ol className="space-y-2">
                  {detail.history.map((event) => (
                    <li
                      key={event.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b pb-2 text-xs last:border-b-0 last:pb-0"
                    >
                      <div>
                        <span className="font-medium text-foreground">
                          {HISTORY_LABEL[event.type]}
                        </span>
                        {event.note && (
                          <span className="text-muted-foreground"> — {event.note}</span>
                        )}
                      </div>
                      <span className="text-muted-foreground tabular-nums">
                        {formatDate(event.occurredAt)} · {formatTime(event.occurredAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Campaign-level performance</CardTitle>
          <CardDescription>
            Select a campaign to inspect its timeline and outcome details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Vehicle</TableHead>
                <TableHead scope="col">Dealership</TableHead>
                <TableHead scope="col">Channel</TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col" className="text-right">Stated cost</TableHead>
                <TableHead scope="col" className="text-right">Days active</TableHead>
                <TableHead scope="col">Outcome</TableHead>
                <TableHead scope="col" className="text-right">
                  <span className="sr-only">Inspect</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((c) => {
                const badge = STATUS_BADGE[c.status];
                const isSelected = selectedCampaignId === c.campaignId;
                return (
                  <TableRow key={c.campaignId} data-state={isSelected ? "selected" : undefined}>
                    <TableCell>
                      <Link
                        href={`/inventory/${c.vehicleId}`}
                        className="font-medium hover:text-primary hover:underline"
                      >
                        {c.make} {c.model}
                      </Link>
                      <div className="text-xs text-muted-foreground">{c.stockReference}</div>
                    </TableCell>
                    <TableCell>{c.dealershipName}</TableCell>
                    <TableCell>{c.channel}</TableCell>
                    <TableCell>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatDailyCost(c.dailyCostEur)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCampaignDuration(c.daysActive)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.soldAfterActivation
                        ? `Sold (${c.daysToSale === 0 ? "<1d" : `${c.daysToSale ?? 0}d`})`
                        : c.status === "active"
                          ? "In progress"
                          : "No sale recorded"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="xs"
                        variant={isSelected ? "secondary" : "ghost"}
                        onClick={() => onSelectCampaign(c.campaignId)}
                      >
                        Timeline
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
