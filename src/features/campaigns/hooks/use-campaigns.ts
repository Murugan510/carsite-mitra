import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useDemoRole } from "@/lib/demo-role";
import {
  campaignKeys,
  dashboardKeys,
  inventoryKeys,
  performanceKeys,
  promoteKeys,
  salesHealthKeys,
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
    placeholderData: (previousData, previousQuery) => {
      const prevParams = previousQuery?.queryKey[2] as CampaignQueryParams | undefined;
      return prevParams?.role === params.role ? previousData : undefined;
    },
  });
}

export function useCampaignDetailQuery(campaignId: string | null) {
  const { role } = useDemoRole();

  return useQuery({
    queryKey: campaignKeys.detail(campaignId ?? "", role),
    queryFn: () => getCampaignDetail(campaignId!, role),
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
    void queryClient.invalidateQueries({ queryKey: salesHealthKeys.all });
    void queryClient.invalidateQueries({ queryKey: promoteKeys.all });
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
