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
