import type { InventoryQueryParams } from "@/types/inventory";

/**
 * Centralised TanStack Query key factories so mutations can invalidate
 * affected views without cross-feature imports.
 */
export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: () => [...dashboardKeys.all, "overview"] as const,
};

export const inventoryKeys = {
  all: ["inventory"] as const,
  list: (params: InventoryQueryParams) => [...inventoryKeys.all, "list", params] as const,
};

export const vehicleDetailKeys = {
  all: ["vehicle-detail"] as const,
  detail: (vehicleId: string) => [...vehicleDetailKeys.all, vehicleId] as const,
};
