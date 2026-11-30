import { describe, expect, it } from "vitest";

import {
  getSelectableTiers,
  getUpgradeTiers,
  resolveDailyBudget,
  validateTierChoice,
} from "./campaign-tiers";

describe("campaign tiers", () => {
  it("offers the recommended tier and above, never below", () => {
    expect(getSelectableTiers("enhanced_tiktok_promotion")).toEqual([
      "enhanced_tiktok_promotion",
      "escalated_intervention",
    ]);
    expect(getUpgradeTiers("social_media_promotion")).toEqual([
      "enhanced_tiktok_promotion",
      "escalated_intervention",
    ]);
    expect(getUpgradeTiers("escalated_intervention")).toEqual([]);
  });

  it("needs a reason above the recommendation and refuses lower tiers", () => {
    const rec = "social_media_promotion" as const;
    expect(validateTierChoice({ chosen: rec, recommended: rec })).toEqual({
      ok: true,
      aboveRecommendation: false,
    });
    expect(validateTierChoice({ chosen: "enhanced_tiktok_promotion", recommended: rec })).toMatchObject(
      { ok: false, status: 400 },
    );
    expect(
      validateTierChoice({ chosen: "enhanced_tiktok_promotion", recommended: rec, urgentReason: "  ok  " }),
    ).toMatchObject({ ok: false });
    expect(
      validateTierChoice({
        chosen: "enhanced_tiktok_promotion",
        recommended: rec,
        urgentReason: "Month-end target",
      }),
    ).toEqual({ ok: true, aboveRecommendation: true });
    expect(
      validateTierChoice({ chosen: "social_media_promotion", recommended: "enhanced_tiktok_promotion" }),
    ).toMatchObject({ ok: false, status: 409 });
  });

  it("defaults to the brief rate, accepts overrides, and requires a budget for escalated", () => {
    expect(resolveDailyBudget("social_media_promotion", undefined)).toEqual({
      ok: true,
      dailyCostEur: 50,
      isBriefRate: true,
    });
    expect(resolveDailyBudget("enhanced_tiktok_promotion", 70)).toEqual({
      ok: true,
      dailyCostEur: 70,
      isBriefRate: false,
    });
    expect(resolveDailyBudget("enhanced_tiktok_promotion", 0)).toMatchObject({ ok: false });
    expect(resolveDailyBudget("escalated_intervention", undefined)).toMatchObject({ ok: false });
    expect(resolveDailyBudget("escalated_intervention", 1)).toMatchObject({ ok: true, dailyCostEur: 1 });
  });
});
