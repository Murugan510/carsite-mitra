import {
  getCampaignPerformanceDetail as mockGetCampaignPerformanceDetail,
  getPerformanceOverview as mockGetPerformanceOverview,
} from "@/mocks/api/performance";
import type { CampaignPerformanceDetail, PerformanceOverview } from "@/types/performance";

export function getPerformanceOverview(): Promise<PerformanceOverview> {
  return mockGetPerformanceOverview();
}

export function getCampaignPerformanceDetail(
  campaignId: string,
): Promise<CampaignPerformanceDetail> {
  return mockGetCampaignPerformanceDetail(campaignId);
}
