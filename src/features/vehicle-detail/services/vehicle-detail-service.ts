import {
  cancelCampaign as mockCancelCampaign,
  decideRecommendation as mockDecideRecommendation,
  getVehicleDetail as mockGetVehicleDetail,
  retryCampaign as mockRetryCampaign,
  updateDemoVehicleStatus as mockUpdateDemoVehicleStatus,
} from "@/mocks/api/vehicle-detail";
import type { UserRole, VehicleStatus } from "@/types/domain";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  RetryCampaignInput,
  VehicleDetail,
} from "@/types/vehicle-detail";

export function getVehicleDetail(vehicleId: string, role: UserRole): Promise<VehicleDetail> {
  return mockGetVehicleDetail(vehicleId, role);
}

export function decideRecommendation(input: DecideRecommendationInput): Promise<VehicleDetail> {
  return mockDecideRecommendation(input);
}

export function retryCampaign(input: RetryCampaignInput): Promise<VehicleDetail> {
  return mockRetryCampaign(input);
}

export function cancelCampaign(input: CancelCampaignInput): Promise<VehicleDetail> {
  return mockCancelCampaign(input);
}

export function updateDemoVehicleStatus(input: {
  vehicleId: string;
  status: VehicleStatus;
  role: UserRole;
}): Promise<VehicleDetail> {
  return mockUpdateDemoVehicleStatus(input);
}
