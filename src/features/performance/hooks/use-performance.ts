import { useQuery } from "@tanstack/react-query";

import { useDemoRole } from "@/lib/demo-role";
import { performanceKeys } from "@/lib/query-keys";

import {
  getCampaignPerformanceDetail,
  getPerformanceOverview,
} from "../services/performance-service";

export function usePerformanceOverviewQuery() {
  const { role } = useDemoRole();

  return useQuery({
    queryKey: performanceKeys.overview(role),
    queryFn: () => getPerformanceOverview(role),
  });
}

export function useCampaignPerformanceDetailQuery(campaignId: string | null) {
  const { role } = useDemoRole();

  return useQuery({
    queryKey: performanceKeys.campaign(campaignId ?? "", role),
    queryFn: () => getCampaignPerformanceDetail(campaignId!, role),
    enabled: campaignId !== null,
  });
}
