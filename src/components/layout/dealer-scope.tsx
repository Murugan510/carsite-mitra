"use client";

import { useDemoRole } from "@/lib/demo-role";
import { getAllowedDealershipIds } from "@/lib/rules/permissions";

/** Header scope line: the whole group, or how many dealerships the demo role is limited to. */
export function DealerScope() {
  const { role } = useDemoRole();
  const allowed = getAllowedDealershipIds(role);
  return (
    <span>
      {allowed === null
        ? "3 Bengaluru dealerships"
        : `${allowed.length} assigned dealership${allowed.length === 1 ? "" : "s"}`}
    </span>
  );
}
