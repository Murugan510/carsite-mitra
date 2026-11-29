import type { CampaignQueryParams } from "@/types/campaigns";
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

export const campaignKeys = {
  all: ["campaigns"] as const,
  list: (params: CampaignQueryParams) => [...campaignKeys.all, "list", params] as const,
  detail: (campaignId: string) => [...campaignKeys.all, "detail", campaignId] as const,
};

export const performanceKeys = {
  all: ["performance"] as const,
  overview: () => [...performanceKeys.all, "overview"] as const,
  campaign: (campaignId: string) => [...performanceKeys.all, "campaign", campaignId] as const,
};
