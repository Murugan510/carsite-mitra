"use client";

import { usePathname, useRouter } from "next/navigation";

import { useDemoRole } from "@/lib/demo-role";
import { canAccessRoute, USER_ROLES } from "@/lib/rules/permissions";
import type { UserRole } from "@/types/domain";

export function RoleSwitcher() {
  const { role, setRole } = useDemoRole();
  const pathname = usePathname();
  const router = useRouter();

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    if (!canAccessRoute(nextRole, pathname)) {
      router.replace("/dashboard");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="demo-role-select" className="text-xs font-medium text-muted-foreground">
        Demo role
      </label>
      <select
        id="demo-role-select"
        value={role}
        onChange={(e) => handleRoleChange(e.target.value as UserRole)}
        className="h-8 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground shadow-2xs transition-colors outline-none hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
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
