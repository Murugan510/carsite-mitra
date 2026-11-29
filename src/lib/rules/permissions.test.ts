import { describe, expect, it } from "vitest";

import {
  canActivateCampaign,
  canRejectOrDeferRecommendation,
  canRetryOrCancelCampaign,
  getAllowedDealershipIds,
  isDealershipInScope,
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
