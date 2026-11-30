import type { UserRole } from "@/types/domain";
import type { StockView } from "@/types/inventory";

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
  /** Ask Marketing to review a vehicle (Sales → Marketing handoff). */
  requestMarketingReview: boolean;
  /** Decline a review request (approval happens by activating a campaign). */
  reviewMarketingRequest: boolean;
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
    requestMarketingReview: true,
    reviewMarketingRequest: true,
    retryOrCancelCampaign: true,
    rejectOrDeferRecommendation: true,
    manageDemoVehicleStatus: true,
  },
  sales_manager: {
    activateCampaign: false,
    requestMarketingReview: true,
    reviewMarketingRequest: false,
    retryOrCancelCampaign: false,
    rejectOrDeferRecommendation: true,
    manageDemoVehicleStatus: true,
  },
  marketing_manager: {
    activateCampaign: true,
    requestMarketingReview: false,
    reviewMarketingRequest: true,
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

export function canRequestMarketingReview(role: UserRole): boolean {
  return ROLE_PERMISSIONS[role].requestMarketingReview;
}

export function canReviewMarketingRequest(role: UserRole): boolean {
  return ROLE_PERMISSIONS[role].reviewMarketingRequest;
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
 * - Stock (`/inventory`) is open to every role; *which views* a role sees is
 *   controlled by `STOCK_VIEWS` below.
 * - Legacy routes `/sales-health`, `/promote`, `/campaign-opportunities` are redirects in next.config.ts
 *   into Stock views, so they are not modules.
 */
export const MODULE_ACCESS = {
  "/dashboard": ALL_ROLES,
  "/inventory": ALL_ROLES,
  "/campaigns": ["dealer_admin", "marketing_manager"],
  "/performance": ALL_ROLES,
} as const satisfies Record<string, readonly UserRole[]>;

export type AppModule = keyof typeof MODULE_ACCESS;

export function canAccessModule(role: UserRole, appModule: AppModule): boolean {
  return (MODULE_ACCESS[appModule] as readonly UserRole[]).includes(role);
}

/**
 * Stock views per role, in display order, plus the view each role opens on.
 * Every role sees every view (read access); the role decides the default view, and
 * the action permissions above decide whether row actions appear.
 * - Dealer Admin opens on All stock.
 * - Sales Manager opens on At risk (decides reject / defer on the vehicle page).
 * - Marketing Manager opens on Ready to promote (activates, retries, cancels).
 */
const ALL_STOCK_VIEWS: readonly StockView[] = ["all", "at-risk", "ready"];

export const STOCK_VIEWS: Record<UserRole, readonly StockView[]> = {
  dealer_admin: ALL_STOCK_VIEWS,
  sales_manager: ALL_STOCK_VIEWS,
  marketing_manager: ALL_STOCK_VIEWS,
};

const DEFAULT_STOCK_VIEW: Record<UserRole, StockView> = {
  dealer_admin: "all",
  sales_manager: "at-risk",
  marketing_manager: "ready",
};

export function getStockViews(role: UserRole): readonly StockView[] {
  return STOCK_VIEWS[role];
}

export function getDefaultStockView(role: UserRole): StockView {
  return DEFAULT_STOCK_VIEW[role];
}

export function canUseStockView(role: UserRole, view: StockView): boolean {
  return STOCK_VIEWS[role].includes(view);
}

/** Route-level guard for direct URL navigation and role switching. */
export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (pathname.startsWith("/inventory/")) return true; // vehicle detail, scope enforced by API
  const matched = (Object.keys(MODULE_ACCESS) as AppModule[]).find(
    (m) => pathname === m || pathname.startsWith(`${m}/`),
  );
  return matched ? canAccessModule(role, matched) : true;
}
