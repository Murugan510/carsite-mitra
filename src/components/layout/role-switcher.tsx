"use client";

import { USER_ROLES } from "@/lib/rules/permissions";
import { useDemoRole } from "@/lib/demo-role";
import type { UserRole } from "@/types/domain";

export function RoleSwitcher() {
  const { role, setRole } = useDemoRole();

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="demo-role-select" className="text-xs font-medium text-muted-foreground">
        Demo role
      </label>
      <select
        id="demo-role-select"
        value={role}
        onChange={(e) => setRole(e.target.value as UserRole)}
        className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-medium text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {USER_ROLES.map((item) => (
          <option key={item.role} value={item.role}>
            {item.label}
          </option>
        ))}
      </select>
    </div>
  );
}
