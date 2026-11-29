import { getDashboardOverview as mockGetDashboardOverview } from "@/mocks/api/dashboard";
import type { DashboardOverview } from "@/types/dashboard";

/** `GET /api/dashboard/overview` (served by the mock API in this prototype). */
export function getDashboardOverview(): Promise<DashboardOverview> {
  return mockGetDashboardOverview();
}
