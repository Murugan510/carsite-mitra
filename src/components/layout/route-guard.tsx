"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useDemoRole } from "@/lib/demo-role";
import { canAccessRoute } from "@/lib/rules/permissions";

export function RouteGuard({ children }: { children: ReactNode }) {
  const { role } = useDemoRole();
  const pathname = usePathname();
  const router = useRouter();
  const allowed = canAccessRoute(role, pathname);

  useEffect(() => {
    if (!allowed) {
      router.replace("/dashboard");
    }
  }, [allowed, router]);

  if (!allowed) {
    return (
      <div role="status" className="py-12 text-center text-sm text-muted-foreground">
        Redirecting to Dashboard…
      </div>
    );
  }

  return <>{children}</>;
}
