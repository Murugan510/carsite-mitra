"use client";

import { ArrowUpRight, Ban, RotateCw } from "lucide-react";
import Link from "next/link";

import { QueryErrorState } from "@/components/shared/query-error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCampaignDailyCost,
  formatCampaignDuration,
  formatDate,
  formatEur,
  formatNumber,
  formatTime,
} from "@/lib/format";
import { canRetryOrCancelCampaign, getRoleLabel } from "@/lib/rules/permissions";
import { cn } from "@/lib/utils";
import type { CampaignDetail } from "@/types/campaigns";
import type { CampaignHistoryRecord, UserRole } from "@/types/domain";

import { CampaignStatusBadge } from "./campaign-status-badge";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  detail?: CampaignDetail;
  isPending: boolean;
  error: Error | null;
  role: UserRole;
  isMutating: boolean;
  onRetryQuery: () => void;
  onRetryCampaign: (campaignId: string) => void;
  onCancelCampaign: (campaignId: string) => void;
};

const HISTORY_LABEL: Record<CampaignHistoryRecord["type"], string> = {
  activation_requested: "Activation requested",
  activated: "Campaign activated",
  activation_failed: "Activation failed",
  cancelled: "Campaign cancelled",
  stopped: "Campaign stopped",
  budget_changed: "Daily budget changed",
  upgraded: "Upgraded to a higher tier",
};

function historyDetail(event: CampaignHistoryRecord): string | null {
  if (event.type === "budget_changed" && event.fromEur != null && event.toEur != null) {
    return `${formatEur(event.fromEur)}/day → ${formatEur(event.toEur)}/day`;
  }
  if (event.type === "upgraded" && event.replacedByCampaignId) {
    return `Replaced by ${event.replacedByCampaignId.toUpperCase()}`;
  }
  return event.note ?? null;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

/** Side drawer with one campaign's summary, outcome and audit timeline. */
export function CampaignDetailSheet({
  open,
  onOpenChange,
  detail,
  isPending,
  error,
  role,
  isMutating,
  onRetryQuery,
  onRetryCampaign,
  onCancelCampaign,
}: Props) {
  const canManage = canRetryOrCancelCampaign(role);
  const item = detail?.item;
  const showRetry = item?.status === "activation_failed" && !item.retryNeedsBudget;
  const retryNote =
    item?.status === "activation_failed"
      ? item.retryNeedsBudget
        ? "The vehicle is now 120+ days, so a retry needs a daily budget. Open the vehicle to retry."
        : item.retryBlockedReason
      : null;
  const showCancel = item?.status === "active";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4 pr-12">
          <SheetTitle>
            {item ? `${item.make} ${item.model}` : "Campaign detail"}
          </SheetTitle>
          <SheetDescription>
            {item
              ? `${item.id.toUpperCase()} · ${item.stockReference} · ${item.dealershipName}`
              : "Campaign lifecycle and audit history."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {isPending ? (
            <div className="space-y-3" role="status" aria-label="Loading campaign detail">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-40 w-full rounded-lg" />
            </div>
          ) : error ? (
            <QueryErrorState title="Campaign detail unavailable" error={error} onRetry={onRetryQuery} />
          ) : !detail || !item ? null : (
            <>
              <section aria-label="Campaign summary" className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <CampaignStatusBadge status={item.status} />
                  <Badge variant="outline">{item.channel}</Badge>
                </div>
                <p className="text-sm font-medium text-foreground">{item.actionLabel}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatCampaignDailyCost(item.dailyCostEur, item.type)} · created{" "}
                  {formatDate(item.createdAt)}
                </p>
                {item.urgentReason && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Urgent (above the age band):</span>{" "}
                    {item.urgentReason}
                  </p>
                )}
                {item.interventionNote && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Extra intervention:</span>{" "}
                    {item.interventionNote}
                  </p>
                )}
              </section>

              <section aria-labelledby="campaign-outcome-heading" className="space-y-2">
                <h3
                  id="campaign-outcome-heading"
                  className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  Outcome <span className="font-normal normal-case">(sample data, not causal)</span>
                </h3>
                <dl className="grid grid-cols-2 gap-2">
                  <Stat
                    label="Days active"
                    value={formatCampaignDuration(detail.performance.daysActive)}
                  />
                  <Stat
                    label="Spend to date"
                    value={formatEur(detail.performance.funnel.campaignSpendEur)}
                  />
                  <Stat
                    label="Enquiries"
                    value={
                      detail.performance.hasChannelData
                        ? formatNumber(detail.performance.funnel.enquiries)
                        : "No channel data yet"
                    }
                  />
                  <Stat
                    label="Result"
                    value={
                      detail.performance.soldAfterActivation
                        ? `Sold ${detail.performance.daysToSale ?? 0}d after activation`
                        : item.status === "active"
                          ? "Running"
                          : "Not sold"
                    }
                  />
                </dl>
              </section>

              <section aria-labelledby="campaign-history-heading" className="space-y-3">
                <h3
                  id="campaign-history-heading"
                  className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  History
                </h3>
                <ol className="relative space-y-4 border-l border-border pl-5">
                  {detail.history.map((event, index) => {
                    const extra = historyDetail(event);
                    const isLatest = index === detail.history.length - 1;
                    return (
                      <li key={event.id} className="relative">
                        <span
                          aria-hidden
                          className={cn(
                            "absolute top-1 -left-[25px] size-2.5 rounded-full ring-4 ring-popover",
                            event.type === "activation_failed"
                              ? "bg-destructive"
                              : isLatest
                                ? "bg-foreground"
                                : "bg-muted-foreground/50",
                          )}
                        />
                        <p className="text-sm font-medium text-foreground">
                          {HISTORY_LABEL[event.type]}
                        </p>
                        {extra && <p className="text-xs text-muted-foreground">{extra}</p>}
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          <time dateTime={event.occurredAt}>
                            {formatDate(event.occurredAt)} · {formatTime(event.occurredAt)}
                          </time>
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </>
          )}
        </div>

        {canManage && retryNote && (
          <p className="border-t px-5 pt-3 text-xs text-muted-foreground">{retryNote}</p>
        )}
        {item && (
          <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-5 py-3">
            <Button
              variant="ghost"
              size="sm"
              render={<Link href={`/inventory/${item.vehicleId}`} />}
              nativeButton={false}
            >
              Open vehicle
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Button>
            {showRetry && (
              <Button
                size="sm"
                disabled={!canManage || isMutating || item.retryBlockedReason !== null}
                title={
                  !canManage
                    ? `${getRoleLabel(role)} cannot retry campaigns`
                    : (item.retryBlockedReason ?? undefined)
                }
                onClick={() => onRetryCampaign(item.id)}
              >
                <RotateCw className="size-3.5" aria-hidden />
                Retry activation
              </Button>
            )}
            {showCancel && (
              <Button
                size="sm"
                variant="outline"
                disabled={!canManage || isMutating}
                title={!canManage ? `${getRoleLabel(role)} cannot cancel campaigns` : undefined}
                onClick={() => onCancelCampaign(item.id)}
              >
                <Ban className="size-3.5" aria-hidden />
                Cancel campaign
              </Button>
            )}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
