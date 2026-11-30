"use client";

import { ArrowLeft, CarFront } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { CANCEL_CAMPAIGN_CONFIRM } from "@/lib/cancel-campaign-copy";
import { useDemoRole } from "@/lib/demo-role";
import { MockApiError } from "@/lib/mock-api";
import { ROLE_PERMISSIONS } from "@/lib/rules/permissions";
import { hasPendingFailedActivation } from "@/lib/rules/recommendation";
import type { RecommendationDecision, VehicleStatus } from "@/types/domain";

import {
  useCancelCampaignMutation,
  useDecideRecommendationMutation,
  useDemoVehicleStatusMutation,
  useRetryCampaignMutation,
  useUpdateCampaignBudgetMutation,
  useUpgradeCampaignMutation,
  useVehicleDetailQuery,
  useDeclineReviewRequestMutation,
  useRequestMarketingReviewMutation,
  useWithdrawReviewRequestMutation,
} from "../hooks/use-vehicle-detail";
import type { CampaignSetupPayload } from "./campaign-setup-fields";
import { CampaignStatusCard } from "./campaign-status-card";
import { InventoryHistoryCard } from "./inventory-history-card";
import { MarketingReviewCard } from "./marketing-review-card";
import { RecommendationPanel } from "./recommendation-panel";
import { SalesHealthCard } from "./sales-health-card";
import { VehicleDetailSkeleton } from "./vehicle-detail-skeleton";
import { VehicleOverviewCard } from "./vehicle-overview-card";

type Props = {
  vehicleId: string;
};

export function VehicleDetailPage({ vehicleId }: Props) {
  const { role } = useDemoRole();
  const { data, error, isPending, isFetching, refetch } =
    useVehicleDetailQuery(vehicleId);

  const decideMutation = useDecideRecommendationMutation(vehicleId);
  const retryMutation = useRetryCampaignMutation(vehicleId);
  const cancelMutation = useCancelCampaignMutation(vehicleId);
  const statusMutation = useDemoVehicleStatusMutation(vehicleId);
  const budgetMutation = useUpdateCampaignBudgetMutation(vehicleId);
  const upgradeMutation = useUpgradeCampaignMutation(vehicleId);
  const reviewRequestMutation = useRequestMarketingReviewMutation(vehicleId);
  const reviewDeclineMutation = useDeclineReviewRequestMutation(vehicleId);
  const reviewWithdrawMutation = useWithdrawReviewRequestMutation(vehicleId);
  // Cancel is irreversible, so it asks first.
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  const activationKeyRef = useRef<string | null>(null);
  const upgradeKeyRef = useRef<string | null>(null);

  const isMutating =
    decideMutation.isPending ||
    retryMutation.isPending ||
    cancelMutation.isPending ||
    statusMutation.isPending ||
    budgetMutation.isPending ||
    upgradeMutation.isPending ||
    reviewRequestMutation.isPending ||
    reviewDeclineMutation.isPending ||
    reviewWithdrawMutation.isPending;

  const activeError =
    decideMutation.error ??
    retryMutation.error ??
    cancelMutation.error ??
    statusMutation.error ??
    null;
  // Budget and upgrade errors are shown next to the campaign they belong to.
  const campaignChangeError =
    budgetMutation.error ?? upgradeMutation.error ?? null;
  // Review-request errors are shown on the Marketing review card.
  const reviewError =
    reviewRequestMutation.error ??
    reviewDeclineMutation.error ??
    reviewWithdrawMutation.error ??
    null;

  const resetMutationErrors = () => {
    decideMutation.reset();
    retryMutation.reset();
    cancelMutation.reset();
    statusMutation.reset();
    budgetMutation.reset();
    upgradeMutation.reset();
    reviewRequestMutation.reset();
    reviewDeclineMutation.reset();
    reviewWithdrawMutation.reset();
  };

  const handleDecide = (
    input: {
      decision: RecommendationDecision;
      note?: string;
      simulateFailure?: boolean;
    } & Partial<CampaignSetupPayload>,
  ) => {
    if (!data?.recommendation) return;
    resetMutationErrors();

    let idempotencyKey: string | undefined;
    if (input.decision === "activate") {
      activationKeyRef.current ??= crypto.randomUUID();
      idempotencyKey = activationKeyRef.current;
    }

    decideMutation.mutate(
      {
        vehicleId: data.vehicle.id,
        recommendationId: data.recommendation.id,
        decision: input.decision,
        role,
        note: input.note,
        idempotencyKey,
        simulateFailure: input.simulateFailure,
        dailyBudgetEur: input.dailyBudgetEur,
        campaignType: input.campaignType,
        urgentReason: input.urgentReason,
        interventionNote: input.interventionNote,
      },
      {
        onSettled: () => {
          activationKeyRef.current = null;
        },
      },
    );
  };

  const handleStatusChange = (status: VehicleStatus) => {
    resetMutationErrors();
    statusMutation.mutate({ status, role });
  };

  const isNotFound = error instanceof MockApiError && error.status === 404;
  const isForbidden = error instanceof MockApiError && error.status === 403;
  // Every role reaches vehicles from Stock; the role's default view opens automatically.
  const fallbackHref = "/inventory";
  const fallbackLabel = "Back to stock";

  const backLink = (
    <Link
      href={fallbackHref}
      className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {fallbackLabel}
    </Link>
  );

  return (
    <>
      <div className="mb-4">{backLink}</div>

      <PageHeader
        title={
          data
            ? `${data.vehicle.make} ${data.vehicle.model}`
            : "Vehicle details"
        }
        description={
          data
            ? `${data.vehicle.stockReference} · ${data.dealership.name}`
            : "Inspect vehicle lifecycle, risk assessment and recommended intervention."
        }
      />

      {isPending ? (
        <>
          <span className="sr-only" role="status">
            Loading vehicle details…
          </span>
          <VehicleDetailSkeleton />
        </>
      ) : isNotFound || isForbidden ? (
        <EmptyState
          icon={CarFront}
          title={
            isForbidden
              ? "Vehicle outside your dealership scope"
              : "Vehicle not found"
          }
          description={error.message}
          action={
            <Link
              href={fallbackHref}
              className="inline-flex h-8 items-center rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-muted"
            >
              Return to stock
            </Link>
          }
        />
      ) : error ? (
        <QueryErrorState
          title="Vehicle details are unavailable"
          error={error}
          onRetry={() => refetch()}
          isRetrying={isFetching}
        />
      ) : (
        <div className="space-y-6">
          <VehicleOverviewCard
            vehicle={data.vehicle}
            dealership={data.dealership}
            daysInStock={data.daysInStock}
            ageingCategory={data.rule.category}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <SalesHealthCard
                explanation={data.flagExplanation}
                olderModel={data.olderModel}
              />
              <MarketingReviewCard
                requests={data.reviewRequests}
                role={role}
                vehicleStatus={data.vehicle.status}
                daysInStock={data.daysInStock}
                hasActiveCampaign={data.campaigns.some((c) => c.status === "active")}
                hasFailedActivation={hasPendingFailedActivation(
                  data.recommendation,
                  data.campaigns,
                )}
                recommendationStatus={data.recommendation?.status ?? null}
                isMutating={isMutating}
                error={reviewError}
                onRequest={(input) => {
                  resetMutationErrors();
                  reviewRequestMutation.mutate({ vehicleId: data.vehicle.id, role, ...input });
                }}
                onDecline={(requestId, reason) => {
                  resetMutationErrors();
                  reviewDeclineMutation.mutate({ requestId, role, reason });
                }}
                onWithdraw={(requestId) => {
                  resetMutationErrors();
                  reviewWithdrawMutation.mutate({ requestId, role });
                }}
              />
            </div>
            <RecommendationPanel
              openReviewRequest={
                data.reviewRequests.find((r) => r.status === "open") ?? null
              }
              rule={data.rule}
              recommendation={data.recommendation}
              vehicleStatus={data.vehicle.status}
              daysInStock={data.daysInStock}
              hasActiveCampaign={data.campaigns.some(
                (c) => c.status === "active",
              )}
              campaigns={data.campaigns}
              campaignHistory={data.campaignHistory}
              role={role}
              isMutating={isMutating}
              mutationError={activeError}
              onDecide={handleDecide}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <CampaignStatusCard
              campaigns={data.campaigns}
              history={data.campaignHistory}
              vehicleStatus={data.vehicle.status}
              recommendation={data.recommendation}
              role={role}
              isMutating={isMutating}
              onRetry={(campaignId, dailyBudgetEur) => {
                resetMutationErrors();
                retryMutation.mutate({ campaignId, role, dailyBudgetEur });
              }}
              onCancel={setCancelTargetId}
              daysInStock={data.daysInStock}
              changeError={campaignChangeError}
              onChangeBudget={(campaignId, dailyBudgetEur) => {
                resetMutationErrors();
                budgetMutation.mutate({ campaignId, role, dailyBudgetEur });
              }}
              onUpgrade={(campaignId, setup) => {
                resetMutationErrors();
                // One key per upgrade attempt (kept until it settles), like activation.
                upgradeKeyRef.current ??= crypto.randomUUID();
                upgradeMutation.mutate(
                  {
                    campaignId,
                    role,
                    targetType: setup.campaignType,
                    dailyBudgetEur: setup.dailyBudgetEur,
                    urgentReason: setup.urgentReason,
                    interventionNote: setup.interventionNote,
                    idempotencyKey: upgradeKeyRef.current,
                  },
                  {
                    onSettled: () => {
                      upgradeKeyRef.current = null;
                    },
                  },
                );
              }}
            />
            <InventoryHistoryCard history={data.inventoryHistory} />
          </div>

          {ROLE_PERMISSIONS[role].manageDemoVehicleStatus &&
            data.vehicle.status !== "sold" && (
              <section
                aria-label="Demo scenario controls"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-muted/20 p-4"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-medium">Demo scenario controls</p>
                  <p className="text-xs text-muted-foreground">
                    Simulate operational status changes to test reserved and
                    sold-while-active conflicts.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.vehicle.status === "available" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isMutating}
                      onClick={() => handleStatusChange("reserved")}
                    >
                      Mark as reserved
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isMutating}
                      onClick={() => handleStatusChange("available")}
                    >
                      Mark as available
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={isMutating}
                    onClick={() => handleStatusChange("sold")}
                  >
                    Mark as sold
                  </Button>
                </div>
              </section>
            )}
        </div>
      )}

      <ConfirmDialog
        open={cancelTargetId !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTargetId(null);
        }}
        {...CANCEL_CAMPAIGN_CONFIRM}
        onConfirm={() => {
          if (cancelTargetId) {
            resetMutationErrors();
            cancelMutation.mutate({ campaignId: cancelTargetId, role });
          }
        }}
      />
    </>
  );
}
