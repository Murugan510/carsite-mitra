"use client";

import { AlertCircle, CheckCircle2, Clock, Megaphone, ShieldAlert, XCircle } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCampaignDailyCost, formatDailyCost, formatDate } from "@/lib/format";
import {
  getAgeingActionDescription,
  getAgeingRuleByCategory,
  isValidDailyBudget,
  requiresEnteredBudget,
  type AgeingRule,
} from "@/lib/rules/ageing";
import { getRoleLabel } from "@/lib/rules/permissions";
import {
  evaluateRecommendationDecision,
  hasPendingFailedActivation,
} from "@/lib/rules/recommendation";
import { cn } from "@/lib/utils";
import type {
  Campaign,
  CampaignHistoryRecord,
  Recommendation,
  RecommendationDecision,
  RecommendationStatus,
  UserRole,
  VehicleStatus,
} from "@/types/domain";

type Props = {
  rule: AgeingRule;
  recommendation: Recommendation | null;
  vehicleStatus: VehicleStatus;
  daysInStock: number;
  hasActiveCampaign: boolean;
  campaigns?: Campaign[];
  campaignHistory?: CampaignHistoryRecord[];
  role: UserRole;
  isMutating: boolean;
  mutationError: Error | null;
  onDecide: (input: {
    decision: RecommendationDecision;
    note?: string;
    simulateFailure?: boolean;
    dailyBudgetEur?: number;
  }) => void;
};

const REC_STATUS_BADGE: Record<
  RecommendationStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  pending: { label: "Pending review", variant: "secondary" },
  activated: { label: "Activated", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  deferred: { label: "Deferred", variant: "outline" },
};

export function RecommendationPanel({
  rule,
  recommendation,
  vehicleStatus,
  daysInStock,
  hasActiveCampaign,
  campaigns = [],
  campaignHistory = [],
  role,
  isMutating,
  mutationError,
  onDecide,
}: Props) {
  const [note, setNote] = useState("");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");

  if (!recommendation) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recommended intervention</CardTitle>
          <CardDescription>
            120-Day Vehicle Sales Accelerator · rule-based recommendation
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm font-medium">{rule.actionLabel}</p>
          <p className="text-sm text-muted-foreground">
            Channel: {rule.channel} · Cost:{" "}
            {formatDailyCost(rule.dailyCostEur, {
              noPromotion: rule.action === "standard_monitoring",
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            No promotional campaign is recommended until a vehicle reaches 60 days in stock.
          </p>
        </CardContent>
      </Card>
    );
  }

  const hasFailedActivation = hasPendingFailedActivation(recommendation, campaigns);
  const activateCheck = evaluateRecommendationDecision({
    vehicleStatus,
    daysInStock,
    hasActiveCampaign,
    recommendationStatus: recommendation.status,
    decision: "activate",
    role,
    hasFailedActivation,
  });
  const rejectCheck = evaluateRecommendationDecision({
    vehicleStatus,
    daysInStock,
    hasActiveCampaign,
    recommendationStatus: recommendation.status,
    decision: "reject",
    role,
  });
  const deferCheck = evaluateRecommendationDecision({
    vehicleStatus,
    daysInStock,
    hasActiveCampaign,
    recommendationStatus: recommendation.status,
    decision: "defer",
    role,
  });

  const statusMeta = REC_STATUS_BADGE[recommendation.status];
  // Once activated, show what the linked campaign actually costs (e.g. an entered 120+ budget).
  const linkedCampaign =
    recommendation.status === "activated"
      ? campaigns.find((c) => c.id === recommendation.campaignId)
      : undefined;
  const costText = linkedCampaign
    ? formatCampaignDailyCost(linkedCampaign.dailyCostEur, linkedCampaign.type)
    : formatDailyCost(recommendation.dailyCostEur);
  const costMissing = !linkedCampaign && recommendation.dailyCostEur === null;
  // 120+ has no stated cost: the person activating sets a daily budget (demo assumption).
  const needsBudget = requiresEnteredBudget(rule) && activateCheck.allowed;
  const budgetValue = budgetInput.trim() === "" ? undefined : Number(budgetInput);
  const budgetValid = isValidDailyBudget(budgetValue);
  const isFirstTimeOverdue =
    rule.category === "120+" && campaigns.length === 0 && !hasActiveCampaign && vehicleStatus !== "sold";
  const activationAttempts = campaignHistory.filter((h) => h.type === "activation_requested").length;
  const permissionBlocker =
    (!activateCheck.allowed && activateCheck.errorStatus === 403 && activateCheck.reason) ||
    (!rejectCheck.allowed && rejectCheck.errorStatus === 403 && rejectCheck.reason) ||
    null;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Recommended intervention</CardTitle>
            <CardDescription>120-Day Vehicle Sales Accelerator</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isFirstTimeOverdue && (
              <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning-foreground">
                First-time intervention overdue
              </Badge>
            )}
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Current recommendation</dt>
            {/* Label, channel and cost all come from the recommendation, so they always agree. */}
            <dd className="text-sm font-medium">
              {getAgeingRuleByCategory(recommendation.ageingCategory).actionLabel}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Channel</dt>
            <dd className="text-sm font-medium">{recommendation.channel}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">
              {recommendation.dailyCostEur === null ? "Daily budget" : "Stated daily cost"}
            </dt>
            <dd
              className={cn(
                "text-sm font-semibold tabular-nums",
                costMissing && "font-normal italic text-muted-foreground",
              )}
            >
              {costText}
            </dd>
          </div>
        </dl>

        <dl className="grid gap-2 rounded-lg border border-border/70 bg-background px-3 py-2 text-xs sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <dt className="text-muted-foreground">Previous campaigns:</dt>
            <dd className="font-medium text-foreground">
              {campaigns.length === 0 ? "None" : campaigns.length}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <dt className="text-muted-foreground">Previous activation attempts:</dt>
            <dd className="font-medium text-foreground">
              {activationAttempts === 0 ? "None" : activationAttempts}
            </dd>
          </div>
        </dl>

        {isFirstTimeOverdue && (
          <p className="text-xs font-medium text-foreground">
            This vehicle has exceeded the 120-day ageing threshold and has no previous promotional campaign.
          </p>
        )}

        {recommendation.dailyCostEur === null && getAgeingActionDescription(rule.category) && (
          <p className="text-xs text-muted-foreground">
            {getAgeingActionDescription(rule.category)}
          </p>
        )}

        {recommendation.decidedAt && recommendation.decidedByRole && (
          <div className="rounded-lg border px-3 py-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{statusMeta.label}</span> by{" "}
            {getRoleLabel(recommendation.decidedByRole)} on {formatDate(recommendation.decidedAt)}
            {recommendation.decisionNote && (
              <span className="block pt-1 text-foreground">“{recommendation.decisionNote}”</span>
            )}
          </div>
        )}

        {vehicleStatus === "sold" && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{activateCheck.reason}</span>
          </div>
        )}

        {vehicleStatus === "reserved" && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
            <span>{activateCheck.reason}</span>
          </div>
        )}

        {hasFailedActivation &&
          activateCheck.errorStatus !== 403 &&
          vehicleStatus === "available" &&
          !hasActiveCampaign && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
            <span>{activateCheck.reason}</span>
          </div>
        )}

        {permissionBlocker && vehicleStatus === "available" && !hasActiveCampaign && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
            <span>{permissionBlocker}</span>
          </div>
        )}

        {mutationError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{mutationError.message}</span>
          </div>
        )}

        {recommendation.status !== "activated" && vehicleStatus !== "sold" && (
          <div className="space-y-3 border-t pt-3">
            <div>
              <label
                htmlFor="decision-note"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Decision note (optional)
              </label>
              <input
                id="decision-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason for activating, rejecting or deferring…"
                className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>

            {needsBudget && (
              <div>
                <label
                  htmlFor="daily-budget"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Daily budget for escalated promotion (€/day, required)
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground" aria-hidden>€</span>
                  <input
                    id="daily-budget"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    aria-describedby="daily-budget-help"
                    aria-invalid={budgetInput !== "" && !budgetValid}
                    className="h-9 w-32 rounded-lg border border-input bg-background px-3 text-sm tabular-nums text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
                  />
                  <span className="text-sm text-muted-foreground">/day</span>
                </div>
                <p id="daily-budget-help" className="mt-1 text-xs text-muted-foreground">
                  The brief gives €50/day and €100/day for the earlier bands but no cost for 120+, so
                  you set it here. Whole euros, at least €1. It is saved on the campaign and used for
                  spend in Insights.
                </p>
              </div>
            )}

            {activateCheck.allowed && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                  className="size-3.5 rounded border-input"
                />
                Simulate channel activation failure (demo scenario)
              </label>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={!activateCheck.allowed || isMutating || (needsBudget && !budgetValid)}
                title={
                  activateCheck.reason ??
                  (needsBudget && !budgetValid ? "Enter a daily budget first" : undefined)
                }
                onClick={() =>
                  onDecide({
                    decision: "activate",
                    note,
                    simulateFailure,
                    dailyBudgetEur: needsBudget ? budgetValue : undefined,
                  })
                }
              >
                <Megaphone className="size-3.5" aria-hidden />
                {isMutating ? "Processing…" : "Activate campaign"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!deferCheck.allowed || isMutating}
                title={deferCheck.reason ?? undefined}
                onClick={() => onDecide({ decision: "defer", note })}
              >
                <Clock className="size-3.5" aria-hidden />
                Defer
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!rejectCheck.allowed || isMutating}
                title={rejectCheck.reason ?? undefined}
                onClick={() => onDecide({ decision: "reject", note })}
              >
                <XCircle className="size-3.5" aria-hidden />
                Reject
              </Button>
            </div>
          </div>
        )}

        {recommendation.status === "activated" && hasActiveCampaign && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="size-4 text-primary" aria-hidden />
            <span>Campaign is active. Manage lifecycle in the Campaign Status section.</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
