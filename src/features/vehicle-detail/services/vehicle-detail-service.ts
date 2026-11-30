import {
  cancelCampaign as mockCancelCampaign,
  decideRecommendation as mockDecideRecommendation,
  getVehicleDetail as mockGetVehicleDetail,
  retryCampaign as mockRetryCampaign,
  updateCampaignBudget as mockUpdateCampaignBudget,
  updateDemoVehicleStatus as mockUpdateDemoVehicleStatus,
  upgradeCampaign as mockUpgradeCampaign,
} from "@/mocks/api/vehicle-detail";
import type { UserRole, VehicleStatus } from "@/types/domain";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  RetryCampaignInput,
  UpdateCampaignBudgetInput,
  UpgradeCampaignInput,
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

/** `PATCH /api/campaigns/{id}/budget`: change the daily budget of any active campaign. */
export function updateCampaignBudget(input: UpdateCampaignBudgetInput): Promise<VehicleDetail> {
  return mockUpdateCampaignBudget(input);
}

/** `POST /api/campaigns/{id}/upgrade`: replace an active campaign with a higher tier in one step. */
export function upgradeCampaign(input: UpgradeCampaignInput): Promise<VehicleDetail> {
  return mockUpgradeCampaign(input);
}
