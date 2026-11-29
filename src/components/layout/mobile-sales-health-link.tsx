"use client";

import { HeartPulse } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useDemoRole } from "@/lib/demo-role";
import { cn } from "@/lib/utils";

import { canViewNavRoute } from "./nav-items";

export function MobileSalesHealthLink() {
  const pathname = usePathname();
  const { role } = useDemoRole();

  if (!canViewNavRoute(role, "/sales-health")) {
    return null;
  }

  const active = pathname === "/sales-health" || pathname.startsWith("/sales-health/");

  return (
    <Link
      href="/sales-health"
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active
          ? "border-primary/25 bg-sidebar-accent font-semibold text-primary"
          : "border-border bg-card text-foreground hover:bg-muted/60",
      )}
    >
      <HeartPulse
        className={cn("size-3.5 shrink-0", active ? "text-primary" : "text-muted-foreground")}
        aria-hidden
      />
      <span>Sales Health</span>
    </Link>
  );
}
