import { getCampaignDetail as mockGetCampaignDetail, getCampaigns as mockGetCampaigns } from "@/mocks/api/campaigns";
import {
  cancelCampaign as mockCancelCampaign,
  retryCampaign as mockRetryCampaign,
} from "@/mocks/api/vehicle-detail";
import type { CampaignDetail, CampaignListResponse, CampaignQueryParams } from "@/types/campaigns";
import type { UserRole } from "@/types/domain";
import type { CancelCampaignInput, RetryCampaignInput, VehicleDetail } from "@/types/vehicle-detail";

export function getCampaigns(params: CampaignQueryParams): Promise<CampaignListResponse> {
  return mockGetCampaigns(params);
}

export function getCampaignDetail(campaignId: string, role: UserRole): Promise<CampaignDetail> {
  return mockGetCampaignDetail(campaignId, role);
}

export function retryCampaign(input: RetryCampaignInput): Promise<VehicleDetail> {
  return mockRetryCampaign(input);
}

export function cancelCampaign(input: CancelCampaignInput): Promise<VehicleDetail> {
  return mockCancelCampaign(input);
}
