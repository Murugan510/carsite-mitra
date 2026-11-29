import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  campaignKeys,
  dashboardKeys,
  inventoryKeys,
  performanceKeys,
  vehicleDetailKeys,
} from "@/lib/query-keys";
import type { UserRole, VehicleStatus } from "@/types/domain";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  RetryCampaignInput,
  VehicleDetail,
} from "@/types/vehicle-detail";

import {
  cancelCampaign,
  decideRecommendation,
  getVehicleDetail,
  retryCampaign,
  updateDemoVehicleStatus,
} from "../services/vehicle-detail-service";

export function useVehicleDetailQuery(vehicleId: string) {
  return useQuery({
    queryKey: vehicleDetailKeys.detail(vehicleId),
    queryFn: () => getVehicleDetail(vehicleId),
  });
}

function useInvalidateRelated(vehicleId: string) {
  const queryClient = useQueryClient();

  const onSuccess = (updated: VehicleDetail) => {
    queryClient.setQueryData(vehicleDetailKeys.detail(vehicleId), updated);
    void queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    void queryClient.invalidateQueries({ queryKey: campaignKeys.all });
    void queryClient.invalidateQueries({ queryKey: performanceKeys.all });
  };

  const onError = () => {
    // Refetch on 409 conflicts or persisted 503 activation_failed state.
    void queryClient.invalidateQueries({ queryKey: vehicleDetailKeys.detail(vehicleId) });
    void queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    void queryClient.invalidateQueries({ queryKey: campaignKeys.all });
    void queryClient.invalidateQueries({ queryKey: performanceKeys.all });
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
