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

const ALL_ROLES: readonly UserRole[] = ["dealer_admin", "sales_manager", "marketing_manager"];

/**
 * Proposed demo module access per role (single source of truth).
 * Used by navigation, the route guard, role switching and the mock list APIs,
 * so hiding a link is never the only control.
 * - `/inventory/[id]` (vehicle detail) is open to all roles: Marketing reaches it from
 *   Promote. The vehicle-detail API still enforces dealership scope.
 */
export const MODULE_ACCESS = {
  "/dashboard": ALL_ROLES,
  "/inventory": ["dealer_admin", "sales_manager"],
  "/sales-health": ["dealer_admin", "sales_manager"],
  "/promote": ["dealer_admin", "marketing_manager"],
  "/campaigns": ["dealer_admin", "marketing_manager"],
  "/performance": ALL_ROLES,
} as const satisfies Record<string, readonly UserRole[]>;

export type AppModule = keyof typeof MODULE_ACCESS;

export function canAccessModule(role: UserRole, appModule: AppModule): boolean {
  return (MODULE_ACCESS[appModule] as readonly UserRole[]).includes(role);
}

/** Route-level guard for direct URL navigation and role switching. */
export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (pathname.startsWith("/inventory/")) return true; // vehicle detail, scope enforced by API
  if (pathname === "/campaign-opportunities" || pathname.startsWith("/campaign-opportunities/")) {
    return canAccessModule(role, "/promote"); // legacy redirect to /promote
  }
  const matched = (Object.keys(MODULE_ACCESS) as AppModule[]).find(
    (m) => pathname === m || pathname.startsWith(`${m}/`),
  );
  return matched ? canAccessModule(role, matched) : true;
}
