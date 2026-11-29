import { getSalesHealth as mockGetSalesHealth } from "@/mocks/api/sales-health";
import type { SalesHealthQueryParams, SalesHealthResponse } from "@/types/sales-health";

export function getSalesHealth(params: SalesHealthQueryParams): Promise<SalesHealthResponse> {
  return mockGetSalesHealth(params);
}
