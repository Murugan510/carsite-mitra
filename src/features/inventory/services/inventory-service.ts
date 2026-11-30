import { getVehicles as mockGetVehicles } from "@/mocks/api/vehicles";
import {
  cancelCampaign as mockCancelCampaign,
  decideRecommendation as mockDecideRecommendation,
  retryCampaign as mockRetryCampaign,
} from "@/mocks/api/vehicle-detail";
import type { InventoryQueryParams, VehicleListResponse } from "@/types/inventory";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  RetryCampaignInput,
  VehicleDetail,
} from "@/types/vehicle-detail";

/** `GET /api/vehicles` (served by the mock API in this prototype). */
export function getVehicles(params: InventoryQueryParams): Promise<VehicleListResponse> {
  return mockGetVehicles(params);
}

/** `POST /api/recommendations/{id}/decision`, used for Activate from the Ready to promote view. */
export function decideRecommendation(input: DecideRecommendationInput): Promise<VehicleDetail> {
  return mockDecideRecommendation(input);
}

/** `POST /api/campaigns/{id}/retry` */
export function retryCampaign(input: RetryCampaignInput): Promise<VehicleDetail> {
  return mockRetryCampaign(input);
}

/** `POST /api/campaigns/{id}/cancel` */
export function cancelCampaign(input: CancelCampaignInput): Promise<VehicleDetail> {
  return mockCancelCampaign(input);
}
