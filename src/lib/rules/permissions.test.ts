import { describe, expect, it } from "vitest";

import {
  canAccessModule,
  canAccessRoute,
  canActivateCampaign,
  canRejectOrDeferRecommendation,
  canRetryOrCancelCampaign,
  getAllowedDealershipIds,
  isDealershipInScope,
  MODULE_ACCESS,
} from "./permissions";

describe("role permissions", () => {
  it("allows Dealer Admin all recommendation and campaign actions", () => {
    expect(canActivateCampaign("dealer_admin")).toBe(true);
    expect(canRetryOrCancelCampaign("dealer_admin")).toBe(true);
    expect(canRejectOrDeferRecommendation("dealer_admin")).toBe(true);
  });

  it("allows Sales Manager to reject/defer but not activate, retry, or cancel campaigns", () => {
    expect(canActivateCampaign("sales_manager")).toBe(false);
    expect(canRetryOrCancelCampaign("sales_manager")).toBe(false);
    expect(canRejectOrDeferRecommendation("sales_manager")).toBe(true);
  });

  it("allows Marketing Manager to activate/retry/cancel but not reject or defer", () => {
    expect(canActivateCampaign("marketing_manager")).toBe(true);
    expect(canRetryOrCancelCampaign("marketing_manager")).toBe(true);
    expect(canRejectOrDeferRecommendation("marketing_manager")).toBe(false);
  });

  it("enforces assigned dealership scope for Sales Manager and group scope for others", () => {
    expect(getAllowedDealershipIds("dealer_admin")).toBeNull();
    expect(getAllowedDealershipIds("marketing_manager")).toBeNull();
    expect(getAllowedDealershipIds("sales_manager")).toEqual(["hsr"]);

    expect(isDealershipInScope("sales_manager", "hsr")).toBe(true);
    expect(isDealershipInScope("sales_manager", "wfd")).toBe(false);
    expect(isDealershipInScope("dealer_admin", "wfd")).toBe(true);
  });
});

describe("canAccessRoute", () => {
  it("blocks Sales Manager from /campaigns, /promote, and nested routes", () => {
    expect(canAccessRoute("sales_manager", "/campaigns")).toBe(false);
    expect(canAccessRoute("sales_manager", "/campaigns/cmp-001")).toBe(false);
    expect(canAccessRoute("sales_manager", "/promote")).toBe(false);
    expect(canAccessRoute("sales_manager", "/promote/veh-001")).toBe(false);
    expect(canAccessRoute("dealer_admin", "/campaigns")).toBe(true);
    expect(canAccessRoute("dealer_admin", "/promote")).toBe(true);
    expect(canAccessRoute("marketing_manager", "/campaigns")).toBe(true);
    expect(canAccessRoute("marketing_manager", "/promote")).toBe(true);
  });

  it("blocks Marketing Manager from /sales-health and unrestricted /inventory list while allowing /inventory/[id]", () => {
    expect(canAccessRoute("marketing_manager", "/sales-health")).toBe(false);
    expect(canAccessRoute("marketing_manager", "/sales-health/detail")).toBe(false);
    expect(canAccessRoute("marketing_manager", "/inventory")).toBe(false);
    expect(canAccessRoute("marketing_manager", "/inventory/veh-022")).toBe(true);
    expect(canAccessRoute("dealer_admin", "/sales-health")).toBe(true);
    expect(canAccessRoute("sales_manager", "/sales-health")).toBe(true);
  });

  it("matches the intended per-role navigation", () => {
    const visible = (role: "dealer_admin" | "sales_manager" | "marketing_manager") =>
      (Object.keys(MODULE_ACCESS) as (keyof typeof MODULE_ACCESS)[]).filter((m) =>
        canAccessModule(role, m),
      );
    expect(visible("dealer_admin")).toEqual([
      "/dashboard", "/inventory", "/sales-health", "/promote", "/campaigns", "/performance",
    ]);
    expect(visible("sales_manager")).toEqual(["/dashboard", "/inventory", "/sales-health", "/performance"]);
    expect(visible("marketing_manager")).toEqual(["/dashboard", "/promote", "/campaigns", "/performance"]);
  });

  it("allows all roles on /dashboard, /inventory/[id], and /performance", () => {
    for (const role of ["dealer_admin", "sales_manager", "marketing_manager"] as const) {
      expect(canAccessRoute(role, "/dashboard")).toBe(true);
      expect(canAccessRoute(role, "/inventory/veh-022")).toBe(true);
      expect(canAccessRoute(role, "/performance")).toBe(true);
    }
  });
});
