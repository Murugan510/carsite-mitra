import {
  getCampaignPerformanceDetail as mockGetCampaignPerformanceDetail,
  getPerformanceOverview as mockGetPerformanceOverview,
} from "@/mocks/api/performance";
import type { UserRole } from "@/types/domain";
import type { CampaignPerformanceDetail, PerformanceOverview } from "@/types/performance";

export function getPerformanceOverview(role: UserRole): Promise<PerformanceOverview> {
  return mockGetPerformanceOverview(role);
}

export function getCampaignPerformanceDetail(
  campaignId: string,
  role: UserRole,
): Promise<CampaignPerformanceDetail> {
  return mockGetCampaignPerformanceDetail(campaignId, role);
}
