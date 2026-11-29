import type { QueryClient } from "@tanstack/react-query";

import type { CampaignQueryParams } from "@/types/campaigns";
import type { UserRole } from "@/types/domain";
import type { InventoryQueryParams } from "@/types/inventory";
import type { PromoteQueryParams } from "@/types/promote";
import type { SalesHealthQueryParams } from "@/types/sales-health";

/**
 * Centralised TanStack Query key factories so mutations can invalidate
 * affected views without cross-feature imports.
 */
export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: (role: UserRole) => [...dashboardKeys.all, "overview", role] as const,
};

export const inventoryKeys = {
  all: ["inventory"] as const,
  list: (params: InventoryQueryParams) => [...inventoryKeys.all, "list", params] as const,
};

export const vehicleDetailKeys = {
  all: ["vehicle-detail"] as const,
  detail: (vehicleId: string, role: UserRole) =>
    [...vehicleDetailKeys.all, vehicleId, role] as const,
};

export const campaignKeys = {
  all: ["campaigns"] as const,
  list: (params: CampaignQueryParams) => [...campaignKeys.all, "list", params] as const,
  detail: (campaignId: string, role: UserRole) =>
    [...campaignKeys.all, "detail", campaignId, role] as const,
};

export const performanceKeys = {
  all: ["performance"] as const,
  overview: (role: UserRole) => [...performanceKeys.all, "overview", role] as const,
  campaign: (campaignId: string, role: UserRole) =>
    [...performanceKeys.all, "campaign", campaignId, role] as const,
};

export const salesHealthKeys = {
  all: ["sales-health"] as const,
  list: (params: SalesHealthQueryParams) => [...salesHealthKeys.all, "list", params] as const,
};

/**
 * Vehicle status, recommendation and campaign mutations affect every module's view of
 * stock, so all server-state caches are invalidated after success *and* failure
 * (a 409/503 still changes authoritative state, e.g. a persisted failed activation).
 * `except` lets a caller skip a key it has just written via `setQueryData`.
 */
export function invalidateAfterCampaignOrVehicleChange(
  queryClient: QueryClient,
  except: readonly (readonly string[])[] = [],
): void {
  const all = [
    vehicleDetailKeys.all,
    inventoryKeys.all,
    dashboardKeys.all,
    campaignKeys.all,
    performanceKeys.all,
    salesHealthKeys.all,
    promoteKeys.all,
  ];
  for (const key of all) {
    if (except.some((e) => e[0] === key[0])) continue;
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

export const promoteKeys = {
  all: ["promote"] as const,
  list: (params: PromoteQueryParams) => [...promoteKeys.all, "list", params] as const,
};
