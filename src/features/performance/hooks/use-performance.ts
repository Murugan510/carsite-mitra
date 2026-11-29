import { useQuery } from "@tanstack/react-query";

import { performanceKeys } from "@/lib/query-keys";

import {
  getCampaignPerformanceDetail,
  getPerformanceOverview,
} from "../services/performance-service";

export function usePerformanceOverviewQuery() {
  return useQuery({
    queryKey: performanceKeys.overview(),
    queryFn: getPerformanceOverview,
  });
}

export function useCampaignPerformanceDetailQuery(campaignId: string | null) {
  return useQuery({
    queryKey: performanceKeys.campaign(campaignId ?? ""),
    queryFn: () => getCampaignPerformanceDetail(campaignId!),
    enabled: campaignId !== null,
  });
}
