import {
  BarChart3,
  CarFront,
  HeartPulse,
  LayoutDashboard,
  Megaphone,
  Target,
  type LucideIcon,
} from "lucide-react";

import { canAccessRoute, ROLE_PERMISSIONS } from "@/lib/rules/permissions";
import type { UserRole } from "@/types/domain";

export type NavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: CarFront },
  { href: "/sales-health", label: "Sales Health", icon: HeartPulse },
  {
    href: "/promote",
    label: "Promote",
    icon: Target,
  },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/performance", label: "Insights", icon: BarChart3 },
];

export function canViewNavRoute(role: UserRole, href: string): boolean {
  if (!canAccessRoute(role, href)) {
    return false;
  }
  if (href === "/inventory") {
    const perms = ROLE_PERMISSIONS[role];
    return perms.manageDemoVehicleStatus || perms.rejectOrDeferRecommendation;
  }
  return true;
}

export function getVisibleNavItems(role: UserRole, placement: "sidebar" | "bottom"): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (placement === "bottom" && item.href === "/sales-health") {
      return false;
    }
    return canViewNavRoute(role, item.href);
  });
}
