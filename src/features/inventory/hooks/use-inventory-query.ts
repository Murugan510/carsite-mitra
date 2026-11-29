import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { InventoryQueryParams } from "@/types/inventory";

import { getVehicles } from "../services/inventory-service";

export const inventoryKeys = {
  all: ["inventory"] as const,
  list: (params: InventoryQueryParams) => [...inventoryKeys.all, "list", params] as const,
};

export function useInventoryQuery(params: InventoryQueryParams) {
  return useQuery({
    queryKey: inventoryKeys.list(params),
    queryFn: () => getVehicles(params),
    placeholderData: keepPreviousData,
  });
}
