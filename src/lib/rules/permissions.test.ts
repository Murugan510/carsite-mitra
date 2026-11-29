import { describe, expect, it } from "vitest";

import {
  canActivateCampaign,
  canRejectOrDeferRecommendation,
  canRetryOrCancelCampaign,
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
});
