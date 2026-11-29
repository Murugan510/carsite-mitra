import type { UserRole } from "@/types/domain";

export type RoleInfo = {
  role: UserRole;
  label: string;
  scopeDescription: string;
};

/**
 * Proposed demo role definitions (PROJECT_CONTEXT.md §1.4).
 * Not fixed requirements from the case-study PDF.
 */
export const USER_ROLES: readonly RoleInfo[] = [
  {
    role: "dealer_admin",
    label: "Dealer Admin",
    scopeDescription: "Group-wide oversight and full campaign/recommendation actions",
  },
  {
    role: "sales_manager",
    label: "Sales Manager",
    scopeDescription: "Inventory health, review, reject or defer recommendations",
  },
  {
    role: "marketing_manager",
    label: "Marketing Manager",
    scopeDescription: "Activate, retry and cancel promotional campaigns",
  },
];

type PermissionSet = {
  activateCampaign: boolean;
  retryOrCancelCampaign: boolean;
  rejectOrDeferRecommendation: boolean;
  manageDemoVehicleStatus: boolean;
};

/**
 * Centralised proposed permission matrix (PROJECT_CONTEXT.md §1.4).
 * Frontend checks are for UX only; the mock API enforces these rules.
 */
export const ROLE_PERMISSIONS: Record<UserRole, PermissionSet> = {
  dealer_admin: {
    activateCampaign: true,
    retryOrCancelCampaign: true,
    rejectOrDeferRecommendation: true,
    manageDemoVehicleStatus: true,
  },
  sales_manager: {
    activateCampaign: false,
    retryOrCancelCampaign: false,
    rejectOrDeferRecommendation: true,
    manageDemoVehicleStatus: true,
  },
  marketing_manager: {
    activateCampaign: true,
    retryOrCancelCampaign: true,
    rejectOrDeferRecommendation: false,
    manageDemoVehicleStatus: false,
  },
};

export function getRoleLabel(role: UserRole): string {
  return USER_ROLES.find((r) => r.role === role)?.label ?? role;
}

export function canActivateCampaign(role: UserRole): boolean {
  return ROLE_PERMISSIONS[role].activateCampaign;
}

export function canRetryOrCancelCampaign(role: UserRole): boolean {
  return ROLE_PERMISSIONS[role].retryOrCancelCampaign;
}

export function canRejectOrDeferRecommendation(role: UserRole): boolean {
  return ROLE_PERMISSIONS[role].rejectOrDeferRecommendation;
}

/**
 * Proposed demo dealership scope (PROJECT_CONTEXT.md §1.4):
 * - Dealer Admin: group-wide (`null` = all dealerships)
 * - Sales Manager: assigned dealership only (`["hsr"]` = HSR Layout)
 * - Marketing Manager: group-wide campaign-relevant scope (`null`)
 */
export const SALES_MANAGER_ASSIGNED_DEALERSHIPS: readonly string[] = ["hsr"];

export function getAllowedDealershipIds(role: UserRole): readonly string[] | null {
  return role === "sales_manager" ? SALES_MANAGER_ASSIGNED_DEALERSHIPS : null;
}

export function isDealershipInScope(role: UserRole, dealershipId: string): boolean {
  const allowed = getAllowedDealershipIds(role);
  return allowed === null || allowed.includes(dealershipId);
}

/**
 * Single source of truth for route-level access derived from `ROLE_PERMISSIONS`.
 * Direct URL navigation and role switching both enforce this guard.
 */
export function canAccessRoute(role: UserRole, pathname: string): boolean {
  const perms = ROLE_PERMISSIONS[role];
  if (
    pathname === "/campaigns" ||
    pathname.startsWith("/campaigns/") ||
    pathname === "/promote" ||
    pathname.startsWith("/promote/") ||
    pathname === "/campaign-opportunities" ||
    pathname.startsWith("/campaign-opportunities/")
  ) {
    return perms.activateCampaign || perms.retryOrCancelCampaign;
  }
  if (pathname === "/sales-health" || pathname.startsWith("/sales-health/")) {
    return perms.rejectOrDeferRecommendation;
  }
  if (pathname === "/inventory") {
    return perms.manageDemoVehicleStatus || perms.rejectOrDeferRecommendation;
  }
  return true;
}
