"use client";

import { AlertCircle, CheckCircle2, Clock, Megaphone, ShieldAlert, XCircle } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDailyCost, formatDate } from "@/lib/format";
import type { AgeingRule } from "@/lib/rules/ageing";
import { getRoleLabel } from "@/lib/rules/permissions";
import { evaluateRecommendationDecision } from "@/lib/rules/recommendation";
import { cn } from "@/lib/utils";
import type {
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
  role: UserRole;
  isMutating: boolean;
  mutationError: Error | null;
  onDecide: (input: {
    decision: RecommendationDecision;
    note?: string;
    simulateFailure?: boolean;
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
  role,
  isMutating,
  mutationError,
  onDecide,
}: Props) {
  const [note, setNote] = useState("");
  const [simulateFailure, setSimulateFailure] = useState(false);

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
            Channel: {rule.channel} · Cost: {formatDailyCost(rule.dailyCostEur)}
          </p>
          <p className="text-xs text-muted-foreground">
            No promotional campaign is recommended until a vehicle reaches 60 days in stock.
          </p>
        </CardContent>
      </Card>
    );
  }

  const activateCheck = evaluateRecommendationDecision({
    vehicleStatus,
    daysInStock,
    hasActiveCampaign,
    recommendationStatus: recommendation.status,
    decision: "activate",
    role,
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
          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Suggested action</dt>
            <dd className="text-sm font-medium">{rule.actionLabel}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Channel</dt>
            <dd className="text-sm font-medium">{recommendation.channel}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Stated daily cost</dt>
            <dd
              className={cn(
                "text-sm font-semibold tabular-nums",
                recommendation.dailyCostEur === null && "font-normal italic text-muted-foreground",
              )}
            >
              {formatDailyCost(recommendation.dailyCostEur)}
            </dd>
          </div>
        </dl>

        {recommendation.dailyCostEur === null && (
          <p className="text-xs text-muted-foreground">
            The case-study brief does not specify a daily cost for 120+ day escalated interventions;
            cost must be confirmed with the dealer before external spend.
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
                disabled={!activateCheck.allowed || isMutating}
                title={activateCheck.reason ?? undefined}
                onClick={() => onDecide({ decision: "activate", note, simulateFailure })}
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
