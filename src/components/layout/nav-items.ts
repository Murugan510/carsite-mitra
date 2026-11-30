import { BarChart3, CarFront, LayoutDashboard, Megaphone, type LucideIcon } from "lucide-react";

import { canAccessModule, type AppModule } from "@/lib/rules/permissions";
import type { UserRole } from "@/types/domain";

export type NavItem = {
  href: AppModule;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
};

/**
 * Four modules. "At risk" and "Ready to promote" are views inside Stock, so the
 * same list serves every role and the mobile bottom bar fits without a header link.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Stock", icon: CarFront },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/performance", label: "Insights", icon: BarChart3 },
];

/** Navigation visibility uses the same module-access table as the route guard and mock APIs. */
export function canViewNavRoute(role: UserRole, href: AppModule): boolean {
  return canAccessModule(role, href);
}

export function getVisibleNavItems(role: UserRole): NavItem[] {
  return NAV_ITEMS.filter((item) => canViewNavRoute(role, item.href));
}
