import { useQuery } from "@tanstack/react-query";

import { salesHealthKeys } from "@/lib/query-keys";
import type { SalesHealthQueryParams } from "@/types/sales-health";

import { getSalesHealth } from "../services/sales-health-service";

export function useSalesHealthQuery(params: SalesHealthQueryParams) {
  return useQuery({
    queryKey: salesHealthKeys.list(params),
    queryFn: () => getSalesHealth(params),
    placeholderData: (previousData, previousQuery) => {
      const prevParams = previousQuery?.queryKey[2] as SalesHealthQueryParams | undefined;
      return prevParams?.role === params.role ? previousData : undefined;
    },
  });
}
