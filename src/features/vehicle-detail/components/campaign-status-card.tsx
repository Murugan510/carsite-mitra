import { AlertCircle, Ban, Megaphone, RotateCw } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCampaignDailyCost, formatDate, formatTime } from "@/lib/format";
import { AGEING_RULES } from "@/lib/rules/ageing";
import {
  canRetryOrCancelCampaign,
  getRoleLabel,
} from "@/lib/rules/permissions";
import {
  describeCampaignLifecycle,
  getRetryBlockReason,
  retryRequiresBudget,
  type CampaignLifecycleKind,
} from "@/lib/rules/recommendation";
import type {
  Campaign,
  CampaignHistoryRecord,
  CampaignStatus,
  Recommendation,
  UserRole,
  VehicleStatus,
} from "@/types/domain";

import {
  CampaignBudgetEditor,
  CampaignRetryWithBudget,
  CampaignUpgradeControl,
} from "./campaign-change-controls";
import type { CampaignSetupPayload } from "./campaign-setup-fields";

type Props = {
  campaigns: Campaign[];
  history: CampaignHistoryRecord[];
  vehicleStatus?: VehicleStatus;
  /** Status of the vehicle's recommendation; a rejected one blocks retry. */
  recommendation?: Pick<Recommendation, "status" | "campaignId"> | null;
  role: UserRole;
  isMutating: boolean;
  onRetry: (campaignId: string, dailyBudgetEur?: number) => void;
  onCancel: (campaignId: string) => void;
  daysInStock: number;
  /** Error from the last budget change or upgrade, shown under the campaigns. */
  changeError?: Error | null;
  onChangeBudget: (campaignId: string, dailyBudgetEur: number) => void;
  onUpgrade: (campaignId: string, setup: CampaignSetupPayload) => void;
};

const LIFECYCLE_BADGE: Record<
  CampaignLifecycleKind,
  "default" | "secondary" | "outline" | "destructive"
> = {
  never_promoted: "outline",
  active: "default",
  cancelled: "outline",
  stopped_sold: "secondary",
  activation_failed: "destructive",
};

const CAMPAIGN_BADGE: Record<
  CampaignStatus,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
  }
> = {
  active: { label: "Active", variant: "default" },
  activation_failed: { label: "Activation failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
  stopped: { label: "Stopped (sold)", variant: "secondary" },
  upgraded: { label: "Upgraded", variant: "secondary" },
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

export function CampaignStatusCard({
  campaigns,
  history,
  vehicleStatus = "available",
  recommendation = null,
  role,
  isMutating,
  onRetry,
  onCancel,
  daysInStock,
  changeError = null,
  onChangeBudget,
  onUpgrade,
}: Props) {
  const canManage = canRetryOrCancelCampaign(role);
  const lifecycle = describeCampaignLifecycle(campaigns, vehicleStatus);
  const actionLabel = (type: Campaign["type"]) =>
    AGEING_RULES.find((r) => r.action === type)?.actionLabel ?? type;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Campaign status &amp; history</CardTitle>
            <CardDescription>
              Current promotional campaigns and append-only lifecycle events.
            </CardDescription>
          </div>
          <Badge variant={LIFECYCLE_BADGE[lifecycle.kind]}>
            {lifecycle.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {campaigns.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Never promoted"
            description={
              vehicleStatus === "reserved"
                ? "No previous promotional campaigns or activation attempts. Campaign activation is blocked while reserved."
                : "No previous promotional campaigns or activation attempts recorded for this vehicle."
            }
          />
        ) : (
          <ul className="space-y-3">
            {campaigns.map((c) => {
              const badge = CAMPAIGN_BADGE[c.status];
              const retryBlockedReason =
                c.status === "activation_failed"
                  ? getRetryBlockReason({
                      vehicleStatus,
                      hasOtherActiveCampaign: campaigns.some(
                        (o) => o.status === "active",
                      ),
                      recommendationStatus:
                        recommendation?.campaignId === c.id
                          ? recommendation.status
                          : null,
                    })
                  : null;
              const retryNeedsBudget =
                c.status === "activation_failed" &&
                retryBlockedReason === null &&
                retryRequiresBudget(c.type, daysInStock);
              return (
                <li key={c.id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                          {actionLabel(c.type)}
                        </span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatCampaignDailyCost(c.dailyCostEur, c.type)} ·
                        Created {formatDate(c.createdAt)}
                        {c.activatedAt &&
                          ` · Activated ${formatDate(c.activatedAt)}`}
                        {c.endedAt && ` · Ended ${formatDate(c.endedAt)}`}
                      </p>
                      {c.urgentReason && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Urgent:</span>{" "}
                          {c.urgentReason}
                        </p>
                      )}
                      {c.interventionNote && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Extra intervention:</span>{" "}
                          {c.interventionNote}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {c.status === "activation_failed" &&
                        !(retryNeedsBudget && canManage) && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              !canManage ||
                              isMutating ||
                              retryBlockedReason !== null
                            }
                            title={
                              !canManage
                                ? `${getRoleLabel(role)} cannot retry campaigns`
                                : (retryBlockedReason ?? undefined)
                            }
                            onClick={() => onRetry(c.id)}
                          >
                            <RotateCw className="size-3.5" aria-hidden />
                            Retry activation
                          </Button>
                        )}
                      {c.status === "active" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!canManage || isMutating}
                          title={
                            !canManage
                              ? `${getRoleLabel(role)} cannot cancel campaigns`
                              : undefined
                          }
                          onClick={() => onCancel(c.id)}
                        >
                          <Ban className="size-3.5" aria-hidden />
                          Cancel campaign
                        </Button>
                      )}
                    </div>
                  </div>
                  {retryNeedsBudget && canManage && (
                    <CampaignRetryWithBudget
                      campaign={c}
                      disabled={isMutating}
                      onRetry={onRetry}
                    />
                  )}
                  {c.status === "active" && canManage && (
                    // Budget: brief rates are defaults, editable for every tier. Upgrade: one
                    // step to a higher tier, offered by the band or early (urgent).
                    <div className="mt-2 flex flex-wrap items-start gap-2">
                      <CampaignBudgetEditor
                        key={`${c.id}-${c.dailyCostEur}`}
                        campaign={c}
                        disabled={isMutating}
                        onChangeBudget={onChangeBudget}
                      />
                      {vehicleStatus === "available" && (
                        <CampaignUpgradeControl
                          key={`${c.id}-${daysInStock}`}
                          campaign={c}
                          daysInStock={daysInStock}
                          disabled={isMutating}
                          onUpgrade={onUpgrade}
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {changeError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{changeError.message}</span>
          </div>
        )}

        {history.length > 0 && (
          <div className="border-t pt-4">
            <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Campaign history
            </h3>
            <ol className="space-y-2">
              {history.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-xs"
                >
                  <div>
                    <span className="font-medium text-foreground">
                      {HISTORY_LABEL[event.type]}
                    </span>
                    {event.note && (
                      <span className="text-muted-foreground">
                        {" "}
                        — {event.note}
                      </span>
                    )}
                  </div>
                  <span className="text-muted-foreground tabular-nums">
                    {formatDate(event.occurredAt)} ·{" "}
                    {formatTime(event.occurredAt)}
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
