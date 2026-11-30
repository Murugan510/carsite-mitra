import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useDemoRole } from "@/lib/demo-role";
import { invalidateAfterCampaignOrVehicleChange, vehicleDetailKeys } from "@/lib/query-keys";
import type { UserRole, VehicleStatus } from "@/types/domain";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  DeclineReviewRequestInput,
  RequestMarketingReviewInput,
  WithdrawReviewRequestInput,
  RetryCampaignInput,
  UpdateCampaignBudgetInput,
  UpgradeCampaignInput,
  VehicleDetail,
} from "@/types/vehicle-detail";

import {
  cancelCampaign,
  decideRecommendation,
  getVehicleDetail,
  retryCampaign,
  updateCampaignBudget,
  updateDemoVehicleStatus,
  upgradeCampaign,
  declineReviewRequest,
  requestMarketingReview,
  withdrawReviewRequest,
} from "../services/vehicle-detail-service";

export function useVehicleDetailQuery(vehicleId: string) {
  const { role } = useDemoRole();

  return useQuery({
    queryKey: vehicleDetailKeys.detail(vehicleId, role),
    queryFn: () => getVehicleDetail(vehicleId, role),
  });
}

function useInvalidateRelated(vehicleId: string) {
  const { role } = useDemoRole();
  const queryClient = useQueryClient();

  const onSuccess = (updated: VehicleDetail) => {
    // The mutation response is authoritative for this vehicle; everything else is refetched.
    queryClient.setQueryData(vehicleDetailKeys.detail(vehicleId, role), updated);
    invalidateAfterCampaignOrVehicleChange(queryClient, [vehicleDetailKeys.all]);
  };

  const onError = () => {
    // Refetch on 409 conflicts or persisted 503 activation_failed state.
    invalidateAfterCampaignOrVehicleChange(queryClient);
  };

  return { onSuccess, onError };
}

export function useDecideRecommendationMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: DecideRecommendationInput) => decideRecommendation(input),
    onSuccess,
    onError,
  });
}

export function useRetryCampaignMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: RetryCampaignInput) => retryCampaign(input),
    onSuccess,
    onError,
  });
}

export function useCancelCampaignMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: CancelCampaignInput) => cancelCampaign(input),
    onSuccess,
    onError,
  });
}

export function useDemoVehicleStatusMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: { status: VehicleStatus; role: UserRole }) =>
      updateDemoVehicleStatus({ vehicleId, ...input }),
    onSuccess,
    onError,
  });
}

export function useUpdateCampaignBudgetMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: UpdateCampaignBudgetInput) => updateCampaignBudget(input),
    onSuccess,
    onError,
  });
}

export function useUpgradeCampaignMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: UpgradeCampaignInput) => upgradeCampaign(input),
    onSuccess,
    onError,
  });
}

export function useRequestMarketingReviewMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: RequestMarketingReviewInput) => requestMarketingReview(input),
    onSuccess,
    onError,
  });
}

export function useDeclineReviewRequestMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: DeclineReviewRequestInput) => declineReviewRequest(input),
    onSuccess,
    onError,
  });
}

export function useWithdrawReviewRequestMutation(vehicleId: string) {
  const { onSuccess, onError } = useInvalidateRelated(vehicleId);
  return useMutation({
    mutationFn: (input: WithdrawReviewRequestInput) => withdrawReviewRequest(input),
    onSuccess,
    onError,
  });
}
