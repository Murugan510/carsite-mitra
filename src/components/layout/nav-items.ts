import {
  BarChart3,
  CarFront,
  HeartPulse,
  LayoutDashboard,
  Megaphone,
  Target,
  type LucideIcon,
} from "lucide-react";

import { canAccessModule, type AppModule } from "@/lib/rules/permissions";
import type { UserRole } from "@/types/domain";

export type NavItem = {
  href: AppModule;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Stock", icon: CarFront },
  { href: "/sales-health", label: "Risks", icon: HeartPulse },
  { href: "/promote", label: "Promote", icon: Target },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/performance", label: "Insights", icon: BarChart3 },
];

/** Navigation visibility uses the same module-access table as the route guard and mock APIs. */
export function canViewNavRoute(role: UserRole, href: AppModule): boolean {
  return canAccessModule(role, href);
}

export function getVisibleNavItems(role: UserRole, placement: "sidebar" | "bottom"): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    // Risks is reached from the mobile header link to keep the bottom bar to five items.
    if (placement === "bottom" && item.href === "/sales-health") {
      return false;
    }
    return canViewNavRoute(role, item.href);
  });
}
