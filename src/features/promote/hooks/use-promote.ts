import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  cancelCampaign,
  decideRecommendation,
  retryCampaign,
} from "@/features/vehicle-detail/services/vehicle-detail-service";
import {
  campaignKeys,
  dashboardKeys,
  inventoryKeys,
  performanceKeys,
  promoteKeys,
  salesHealthKeys,
  vehicleDetailKeys,
} from "@/lib/query-keys";
import type { PromoteQueryParams } from "@/types/promote";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  RetryCampaignInput,
} from "@/types/vehicle-detail";

import { getPromoteVehicles } from "../services/promote-service";

export function usePromoteQuery(params: PromoteQueryParams) {
  return useQuery({
    queryKey: promoteKeys.list(params),
    queryFn: () => getPromoteVehicles(params),
    placeholderData: (previousData, previousQuery) => {
      const prevParams = previousQuery?.queryKey[2] as PromoteQueryParams | undefined;
      return prevParams?.role === params.role ? previousData : undefined;
    },
  });
}

function useInvalidatePromoteRelated() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: promoteKeys.all });
    void queryClient.invalidateQueries({ queryKey: campaignKeys.all });
    void queryClient.invalidateQueries({ queryKey: vehicleDetailKeys.all });
    void queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    void queryClient.invalidateQueries({ queryKey: performanceKeys.all });
    void queryClient.invalidateQueries({ queryKey: salesHealthKeys.all });
  };

  return { onSuccess: invalidateAll, onError: invalidateAll };
}

export function useActivatePromotionMutation() {
  const { onSuccess, onError } = useInvalidatePromoteRelated();
  return useMutation({
    mutationFn: (input: Omit<DecideRecommendationInput, "decision">) =>
      decideRecommendation({ ...input, decision: "activate" }),
    onSuccess,
    onError,
  });
}

export function useRetryPromotionCampaignMutation() {
  const { onSuccess, onError } = useInvalidatePromoteRelated();
  return useMutation({
    mutationFn: (input: RetryCampaignInput) => retryCampaign(input),
    onSuccess,
    onError,
  });
}

export function useCancelPromotionCampaignMutation() {
  const { onSuccess, onError } = useInvalidatePromoteRelated();
  return useMutation({
    mutationFn: (input: CancelCampaignInput) => cancelCampaign(input),
    onSuccess,
    onError,
  });
}
