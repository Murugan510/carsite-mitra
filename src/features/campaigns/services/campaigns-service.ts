import { getCampaignDetail as mockGetCampaignDetail, getCampaigns as mockGetCampaigns } from "@/mocks/api/campaigns";
import {
  cancelCampaign as mockCancelCampaign,
  retryCampaign as mockRetryCampaign,
} from "@/mocks/api/vehicle-detail";
import type { CampaignDetail, CampaignListResponse, CampaignQueryParams } from "@/types/campaigns";
import type { CancelCampaignInput, RetryCampaignInput, VehicleDetail } from "@/types/vehicle-detail";

export function getCampaigns(params: CampaignQueryParams): Promise<CampaignListResponse> {
  return mockGetCampaigns(params);
}

export function getCampaignDetail(campaignId: string): Promise<CampaignDetail> {
  return mockGetCampaignDetail(campaignId);
}

export function retryCampaign(input: RetryCampaignInput): Promise<VehicleDetail> {
  return mockRetryCampaign(input);
}

export function cancelCampaign(input: CancelCampaignInput): Promise<VehicleDetail> {
  return mockCancelCampaign(input);
}
