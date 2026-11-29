import { useQuery } from "@tanstack/react-query";

import { inventoryKeys } from "@/lib/query-keys";
import type { InventoryQueryParams } from "@/types/inventory";

import { getVehicles } from "../services/inventory-service";

export function useInventoryQuery(params: InventoryQueryParams) {
  return useQuery({
    queryKey: inventoryKeys.list(params),
    queryFn: () => getVehicles(params),
    placeholderData: (previousData, previousQuery) => {
      const prevParams = previousQuery?.queryKey[2] as InventoryQueryParams | undefined;
      return prevParams?.role === params.role ? previousData : undefined;
    },
  });
}
