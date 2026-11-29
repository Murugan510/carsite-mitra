import { useQuery } from "@tanstack/react-query";

import { useDemoRole } from "@/lib/demo-role";
import { dashboardKeys } from "@/lib/query-keys";

import { getDashboardOverview } from "../services/dashboard-service";

export function useDashboardOverview() {
  const { role } = useDemoRole();

  return useQuery({
    queryKey: dashboardKeys.overview(role),
    queryFn: () => getDashboardOverview(role),
  });
}
