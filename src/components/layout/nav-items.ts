import {
  BarChart3,
  CarFront,
  HeartPulse,
  LayoutDashboard,
  Megaphone,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: CarFront },
  { href: "/sales-health", label: "Sales Health", icon: HeartPulse },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/performance", label: "Performance", icon: BarChart3 },
];
