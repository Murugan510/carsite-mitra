import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  campaignKeys,
  dashboardKeys,
  inventoryKeys,
  performanceKeys,
  vehicleDetailKeys,
} from "@/lib/query-keys";
import type { CampaignQueryParams } from "@/types/campaigns";
import type { CancelCampaignInput, RetryCampaignInput } from "@/types/vehicle-detail";

import {
  cancelCampaign,
  getCampaignDetail,
  getCampaigns,
  retryCampaign,
} from "../services/campaigns-service";

export function useCampaignsQuery(params: CampaignQueryParams) {
  return useQuery({
    queryKey: campaignKeys.list(params),
    queryFn: () => getCampaigns(params),
    placeholderData: keepPreviousData,
  });
}

export function useCampaignDetailQuery(campaignId: string | null) {
  return useQuery({
    queryKey: campaignKeys.detail(campaignId ?? ""),
    queryFn: () => getCampaignDetail(campaignId!),
    enabled: campaignId !== null,
  });
}

function useInvalidateCampaignRelated() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: campaignKeys.all });
    void queryClient.invalidateQueries({ queryKey: vehicleDetailKeys.all });
    void queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    void queryClient.invalidateQueries({ queryKey: performanceKeys.all });
  };

  return { onSuccess: invalidateAll, onError: invalidateAll };
}

export function useRetryCampaignFromListMutation() {
  const { onSuccess, onError } = useInvalidateCampaignRelated();
  return useMutation({
    mutationFn: (input: RetryCampaignInput) => retryCampaign(input),
    onSuccess,
    onError,
  });
}

export function useCancelCampaignFromListMutation() {
  const { onSuccess, onError } = useInvalidateCampaignRelated();
  return useMutation({
    mutationFn: (input: CancelCampaignInput) => cancelCampaign(input),
    onSuccess,
    onError,
  });
}
