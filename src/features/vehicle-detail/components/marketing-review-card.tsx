"use client";

import { AlertCircle, Inbox, Send, Undo2, XCircle } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import {
  canRequestMarketingReview,
  canReviewMarketingRequest,
  getRoleLabel,
} from "@/lib/rules/permissions";
import {
  DECLINE_REASON_MIN_LENGTH,
  evaluateReviewRequest,
  isValidDeclineReason,
  isValidReviewReason,
  REVIEW_REASON_MIN_LENGTH,
} from "@/lib/rules/review-request";
import { cn } from "@/lib/utils";
import type {
  MarketingReviewRequest,
  RecommendationStatus,
  ReviewRequestStatus,
  ReviewRequestUrgency,
  UserRole,
  VehicleStatus,
} from "@/types/domain";

type Props = {
  requests: MarketingReviewRequest[];
  role: UserRole;
  vehicleStatus: VehicleStatus;
  daysInStock: number;
  hasActiveCampaign: boolean;
  hasFailedActivation: boolean;
  recommendationStatus: RecommendationStatus | null;
  isMutating: boolean;
  error: Error | null;
  onRequest: (input: { reason: string; salesContext?: string; urgency: ReviewRequestUrgency }) => void;
  onDecline: (requestId: string, reason: string) => void;
  onWithdraw: (requestId: string) => void;
};

const STATUS_BADGE: Record<
  ReviewRequestStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  open: { label: "Open", variant: "default" },
  approved: { label: "Approved", variant: "secondary" },
  declined: { label: "Declined", variant: "destructive" },
  withdrawn: { label: "Withdrawn", variant: "outline" },
};

const fieldClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

/**
 * Sales → Marketing handoff on the vehicle page (demo assumption, decided with the user).
 * Sales asks for a review with a reason, context and urgency. Marketing approves by
 * activating a campaign (Recommended intervention) or declines with a reason.
 */
export function MarketingReviewCard({
  requests,
  role,
  vehicleStatus,
  daysInStock,
  hasActiveCampaign,
  hasFailedActivation,
  recommendationStatus,
  isMutating,
  error,
  onRequest,
  onDecline,
  onWithdraw,
}: Props) {
  const open = requests.find((r) => r.status === "open") ?? null;
  const closed = requests.filter((r) => r.status !== "open");
  const canRequest = canRequestMarketingReview(role);
  const canReview = canReviewMarketingRequest(role);
  const check = evaluateReviewRequest({
    role,
    vehicleStatus,
    daysInStock,
    hasActiveCampaign,
    hasFailedActivation,
    recommendationStatus,
    hasOpenRequest: open !== null,
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Marketing review</CardTitle>
            <CardDescription>
              Sales asks Marketing to review this vehicle. Activating a campaign approves the request.
            </CardDescription>
          </div>
          {open && (
            <Badge variant={open.urgency === "high" ? "destructive" : "default"}>
              {open.urgency === "high" ? "Requested · High urgency" : "Requested"}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {open ? (
          <OpenRequest
            request={open}
            canWithdraw={canRequest}
            canDecline={canReview}
            isMutating={isMutating}
            onDecline={onDecline}
            onWithdraw={onWithdraw}
          />
        ) : canRequest && check.allowed ? (
          <RequestForm isMutating={isMutating} onRequest={onRequest} />
        ) : (
          <p className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            <Inbox className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
            <span>
              {!canRequest
                ? hasActiveCampaign || vehicleStatus !== "available" || daysInStock < 60
                  ? "No open request from Sales."
                  : "No open request from Sales. Marketing can still activate a campaign directly."
                : check.allowed
                  ? null
                  : check.reason}
            </span>
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{error.message}</span>
          </div>
        )}

        {closed.length > 0 && (
          <section aria-labelledby="review-history-heading" className="space-y-2 border-t pt-3">
            <h3
              id="review-history-heading"
              className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              Earlier requests
            </h3>
            <ul className="space-y-2">
              {closed.map((r) => (
                <li key={r.id} className="space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={STATUS_BADGE[r.status].variant}>{STATUS_BADGE[r.status].label}</Badge>
                    <span className="text-muted-foreground">
                      Requested {formatDate(r.requestedAt)} by {getRoleLabel(r.requestedByRole)}
                      {r.closedAt && ` · closed ${formatDate(r.closedAt)}`}
                      {r.closedByRole && ` by ${getRoleLabel(r.closedByRole)}`}
                    </span>
                  </div>
                  <p className="text-muted-foreground">“{r.reason}”</p>
                  {r.closeNote && (
                    <p className="text-foreground">
                      {r.status === "declined" ? "Declined: " : ""}
                      {r.closeNote}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>
    </Card>
  );
}

function OpenRequest({
  request,
  canWithdraw,
  canDecline,
  isMutating,
  onDecline,
  onWithdraw,
}: {
  request: MarketingReviewRequest;
  canWithdraw: boolean;
  canDecline: boolean;
  isMutating: boolean;
  onDecline: (requestId: string, reason: string) => void;
  onWithdraw: (requestId: string) => void;
}) {
  const [declining, setDeclining] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const declineValid = isValidDeclineReason(declineReason);
  const declineId = `decline-${request.id}`;

  return (
    <div className="space-y-3">
      <dl className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">
            Requested by {getRoleLabel(request.requestedByRole)} on {formatDate(request.requestedAt)}
          </dt>
          <dd className="mt-0.5 text-foreground">{request.reason}</dd>
        </div>
        {request.salesContext && (
          <div>
            <dt className="text-xs text-muted-foreground">Sales context</dt>
            <dd className="mt-0.5 text-foreground">{request.salesContext}</dd>
          </div>
        )}
      </dl>

      {canDecline && (
        <p className="text-xs text-muted-foreground">
          To approve, activate a campaign in <span className="font-medium text-foreground">Recommended intervention</span>;
          the request is approved and linked to it.
        </p>
      )}

      {declining ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (declineValid) onDecline(request.id, declineReason.trim());
          }}
        >
          <label htmlFor={declineId} className="block text-xs font-medium text-muted-foreground">
            Reason for declining (required, shown to Sales)
          </label>
          <textarea
            id={declineId}
            rows={2}
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            aria-invalid={declineReason !== "" && !declineValid}
            aria-describedby={`${declineId}-help`}
            placeholder="e.g. Budget is committed to 90+ day stock this week"
            className={fieldClass}
          />
          <p id={`${declineId}-help`} className="text-xs text-muted-foreground">
            At least {DECLINE_REASON_MIN_LENGTH} characters. The recommendation stays pending, so
            Sales can defer, reject or ask again later.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              variant="destructive"
              disabled={isMutating || !declineValid}
            >
              <XCircle className="size-3.5" aria-hidden />
              Decline request
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setDeclining(false)}>
              Back
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canDecline && (
            <Button size="sm" variant="outline" disabled={isMutating} onClick={() => setDeclining(true)}>
              <XCircle className="size-3.5" aria-hidden />
              Decline…
            </Button>
          )}
          {canWithdraw && (
            <Button
              size="sm"
              variant="outline"
              disabled={isMutating}
              onClick={() => onWithdraw(request.id)}
            >
              <Undo2 className="size-3.5" aria-hidden />
              Withdraw request
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function RequestForm({
  isMutating,
  onRequest,
}: {
  isMutating: boolean;
  onRequest: Props["onRequest"];
}) {
  const [reason, setReason] = useState("");
  const [salesContext, setSalesContext] = useState("");
  const [urgency, setUrgency] = useState<ReviewRequestUrgency>("normal");
  const reasonValid = isValidReviewReason(reason);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reasonValid) return;
        onRequest({
          reason: reason.trim(),
          salesContext: salesContext.trim() || undefined,
          urgency,
        });
      }}
    >
      <div>
        <label htmlFor="review-reason" className="mb-1 block text-xs font-medium text-muted-foreground">
          Why does it need marketing support? (required)
        </label>
        <textarea
          id="review-reason"
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={reason !== "" && !reasonValid}
          aria-describedby="review-reason-help"
          placeholder="e.g. Two test drives, no offer; buyers say the price looks high"
          className={fieldClass}
        />
        <p id="review-reason-help" className="mt-1 text-xs text-muted-foreground">
          At least {REVIEW_REASON_MIN_LENGTH} characters.
        </p>
      </div>
      <div>
        <label htmlFor="review-context" className="mb-1 block text-xs font-medium text-muted-foreground">
          Sales context (optional)
        </label>
        <textarea
          id="review-context"
          rows={2}
          value={salesContext}
          onChange={(e) => setSalesContext(e.target.value)}
          placeholder="e.g. Price already cut once; weekend footfall is strongest"
          className={fieldClass}
        />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-muted-foreground">Urgency</legend>
        <div className="flex gap-2">
          {(["normal", "high"] as const).map((u) => (
            <label
              key={u}
              className={cn(
                "flex cursor-pointer items-center rounded-lg border px-3 py-1.5 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                urgency === u
                  ? "border-foreground bg-muted font-medium shadow-[inset_0_0_0_1px_var(--foreground)]"
                  : "hover:bg-muted/50",
              )}
            >
              <input
                type="radio"
                name="review-urgency"
                value={u}
                checked={urgency === u}
                onChange={() => setUrgency(u)}
                className="sr-only"
              />
              {u === "normal" ? "Normal" : "High"}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" size="sm" disabled={isMutating || !reasonValid}>
        <Send className="size-3.5" aria-hidden />
        Request marketing review
      </Button>
    </form>
  );
}
