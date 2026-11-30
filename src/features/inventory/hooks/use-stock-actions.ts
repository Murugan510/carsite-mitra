import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useDemoRole } from "@/lib/demo-role";
import { invalidateAfterCampaignOrVehicleChange } from "@/lib/query-keys";
import type { VehicleListItem } from "@/types/inventory";

import { cancelCampaign, decideRecommendation, retryCampaign } from "../services/inventory-service";

/**
 * Row actions for the Ready to promote view (activate / retry / cancel).
 * The mock API is authoritative: every outcome, including errors, refetches all module
 * caches so the list, Dashboard, Campaigns and Insights stay consistent.
 */
export function useStockActions() {
  const { role } = useDemoRole();
  const queryClient = useQueryClient();
  const refresh = () => invalidateAfterCampaignOrVehicleChange(queryClient);

  const activate = useMutation({
    mutationFn: (item: VehicleListItem) =>
      decideRecommendation({
        vehicleId: item.id,
        recommendationId: item.recommendationId!,
        decision: "activate",
        role,
        idempotencyKey: crypto.randomUUID(),
      }),
    onSettled: refresh,
  });

  const retry = useMutation({
    mutationFn: (campaignId: string) => retryCampaign({ campaignId, role }),
    onSettled: refresh,
  });

  const cancel = useMutation({
    mutationFn: (campaignId: string) => cancelCampaign({ campaignId, role }),
    onSettled: refresh,
  });

  return {
    activate: (item: VehicleListItem) => {
      retry.reset();
      cancel.reset();
      activate.mutate(item);
    },
    retry: (campaignId: string) => {
      activate.reset();
      cancel.reset();
      retry.mutate(campaignId);
    },
    cancel: (campaignId: string) => {
      activate.reset();
      retry.reset();
      cancel.mutate(campaignId);
    },
    isMutating: activate.isPending || retry.isPending || cancel.isPending,
    error: activate.error ?? retry.error ?? cancel.error ?? null,
    clearError: () => {
      activate.reset();
      retry.reset();
      cancel.reset();
    },
  };
}
