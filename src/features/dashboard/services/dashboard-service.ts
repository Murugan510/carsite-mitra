import { getDashboardOverview as mockGetDashboardOverview } from "@/mocks/api/dashboard";
import type { DashboardOverview } from "@/types/dashboard";
import type { UserRole } from "@/types/domain";

/** `GET /api/dashboard/overview` (served by the mock API in this prototype). */
export function getDashboardOverview(role: UserRole): Promise<DashboardOverview> {
  return mockGetDashboardOverview(role);
}
