import { getVehicles as mockGetVehicles } from "@/mocks/api/vehicles";
import type { InventoryQueryParams, VehicleListResponse } from "@/types/inventory";

/** `GET /api/vehicles` (served by the mock API in this prototype). */
export function getVehicles(params: InventoryQueryParams): Promise<VehicleListResponse> {
  return mockGetVehicles(params);
}
