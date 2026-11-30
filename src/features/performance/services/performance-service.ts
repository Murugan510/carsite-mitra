import { getPerformanceOverview as mockGetPerformanceOverview } from "@/mocks/api/performance";
import type { UserRole } from "@/types/domain";
import type { PerformanceOverview } from "@/types/performance";

/** `GET /api/performance/campaigns` — aggregate indicators only. */
export function getPerformanceOverview(role: UserRole): Promise<PerformanceOverview> {
  return mockGetPerformanceOverview(role);
}
