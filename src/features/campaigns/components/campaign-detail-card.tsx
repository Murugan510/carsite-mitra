import { Ban, RotateCw, X } from "lucide-react";
import Link from "next/link";

import { QueryErrorState } from "@/components/shared/query-error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCampaignDuration,
  formatCampaignDailyCost,
  formatDate,
  formatEur,
  formatNumber,
  formatTime,
} from "@/lib/format";
import { canRetryOrCancelCampaign, getRoleLabel } from "@/lib/rules/permissions";
import type { CampaignDetail } from "@/types/campaigns";
import type { CampaignHistoryRecord, UserRole } from "@/types/domain";

type Props = {
  detail?: CampaignDetail;
  isPending: boolean;
  error: Error | null;
  role: UserRole;
  isMutating: boolean;
  onRetryQuery: () => void;
  onClose: () => void;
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
  upgraded: "Upgraded to a higher band",
};

export function CampaignDetailCard({
  detail,
  isPending,
  error,
  role,
  isMutating,
  onRetryQuery,
  onClose,
  onRetryCampaign,
  onCancelCampaign,
}: Props) {
  const canManage = canRetryOrCancelCampaign(role);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Campaign detail &amp; history</CardTitle>
        <CardDescription>
          {detail
            ? `${detail.item.id.toUpperCase()} · ${detail.item.make} ${detail.item.model} (${detail.item.stockReference})`
            : "Inspect campaign lifecycle and audit events."}
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon-xs" onClick={onClose} aria-label="Close campaign detail">
            <X className="size-4" aria-hidden />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-32 w-full rounded-lg" />
        ) : error ? (
          <QueryErrorState title="Campaign detail unavailable" error={error} onRetry={onRetryQuery} />
        ) : !detail ? null : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{detail.item.actionLabel}</span>
                  <Badge variant="outline">{detail.item.channel}</Badge>
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatCampaignDailyCost(detail.item.dailyCostEur, detail.item.type)} · {detail.item.dealershipName} ·{" "}
                  <Link
                    href={`/inventory/${detail.item.vehicleId}`}
                    className="font-medium text-primary hover:underline"
                  >
                    Open vehicle detail
                  </Link>
                </p>
              </div>
              <div className="flex items-center gap-2">
                {detail.item.status === "activation_failed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!canManage || isMutating}
                    title={
                      !canManage ? `${getRoleLabel(role)} cannot retry campaigns` : undefined
                    }
                    onClick={() => onRetryCampaign(detail.item.id)}
                  >
                    <RotateCw className="size-3.5" aria-hidden />
                    Retry activation
                  </Button>
                )}
                {detail.item.status === "active" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!canManage || isMutating}
                    title={
                      !canManage ? `${getRoleLabel(role)} cannot cancel campaigns` : undefined
                    }
                    onClick={() => onCancelCampaign(detail.item.id)}
                  >
                    <Ban className="size-3.5" aria-hidden />
                    Cancel campaign
                  </Button>
                )}
              </div>
            </div>

            <section aria-label="Campaign outcome" className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">
                Outcome <span className="font-normal">(sample data, not causal)</span>
              </h3>
              <dl className="grid gap-3 rounded-lg border bg-background p-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-muted-foreground">Days active</dt>
                  <dd className="font-medium tabular-nums">
                    {formatCampaignDuration(detail.performance.daysActive)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Spend to date</dt>
                  <dd className="font-medium tabular-nums">
                    {formatEur(detail.performance.funnel.campaignSpendEur)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Enquiries</dt>
                  <dd className="font-medium tabular-nums">
                    {formatNumber(detail.performance.funnel.enquiries)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Result</dt>
                  <dd className="font-medium">
                    {detail.performance.soldAfterActivation
                      ? `Sold ${detail.performance.daysToSale ?? 0}d after activation`
                      : detail.item.status === "active"
                        ? "Running"
                        : "Not sold"}
                  </dd>
                </div>
              </dl>
            </section>

            <ol className="space-y-2" aria-label="Campaign history">
              {detail.history.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b pb-2 text-xs last:border-b-0 last:pb-0"
                >
                  <div>
                    <span className="font-medium text-foreground">
                      {HISTORY_LABEL[event.type]}
                    </span>
                    {event.note && <span className="text-muted-foreground"> — {event.note}</span>}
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
  );
}
