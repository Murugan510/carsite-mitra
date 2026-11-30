import type { CampaignType } from "@/types/domain";

import { AGEING_RULES, isValidDailyBudget, type AgeingRule } from "./ageing";

/**
 * Campaign tiers, lowest to highest. The age band *recommends* a tier; for urgent cases the
 * person activating may choose a higher one with a reason (demo assumption, decided with
 * the user). Lower tiers than the recommendation are not offered.
 */
export const CAMPAIGN_TIERS: readonly CampaignType[] = [
  "social_media_promotion",
  "enhanced_tiktok_promotion",
  "escalated_intervention",
];

/** Minimum length of the reason required when choosing a tier above the recommendation. */
export const URGENT_REASON_MIN_LENGTH = 5;

export function getTierRank(type: CampaignType): number {
  return CAMPAIGN_TIERS.indexOf(type);
}

export function getTierRule(type: CampaignType): AgeingRule {
  const rule = AGEING_RULES.find((r) => r.action === type);
  if (!rule) throw new Error(`No ageing rule for campaign type "${type}".`);
  return rule;
}

/** Tiers a user may activate for a vehicle whose band recommends `recommended`. */
export function getSelectableTiers(recommended: CampaignType): CampaignType[] {
  return CAMPAIGN_TIERS.filter((t) => getTierRank(t) >= getTierRank(recommended));
}

/** Tiers an active campaign can be upgraded to: strictly higher than its own. */
export function getUpgradeTiers(current: CampaignType): CampaignType[] {
  return CAMPAIGN_TIERS.filter((t) => getTierRank(t) > getTierRank(current));
}

export function isAboveRecommendation(chosen: CampaignType, recommended: CampaignType): boolean {
  return getTierRank(chosen) > getTierRank(recommended);
}

export function isValidUrgentReason(reason: string | null | undefined): boolean {
  return (reason?.trim().length ?? 0) >= URGENT_REASON_MIN_LENGTH;
}

/** The brief's stated daily rate for a tier, or `null` when the brief states none (120+). */
export function getBriefDailyRate(type: CampaignType): number | null {
  return getTierRule(type).dailyCostEur;
}

export type BudgetResolution =
  | { ok: true; dailyCostEur: number; isBriefRate: boolean }
  | { ok: false; reason: string };

/**
 * Daily budget for a new campaign of `type`. Brief-priced tiers default to their stated
 * rate and may be overridden (demo assumption, decided with the user); the 120+ tier has
 * no stated rate, so a budget must be entered. Budgets are whole euros, at least €1.
 */
export function resolveDailyBudget(
  type: CampaignType,
  entered: number | null | undefined,
): BudgetResolution {
  const briefRate = getBriefDailyRate(type);
  if (entered === undefined || entered === null) {
    return briefRate === null
      ? {
          ok: false,
          reason:
            "Enter a daily budget (whole euros, at least €1). The brief states no cost for the escalated promotion.",
        }
      : { ok: true, dailyCostEur: briefRate, isBriefRate: true };
  }
  if (!isValidDailyBudget(entered)) {
    return { ok: false, reason: "Enter a daily budget in whole euros, at least €1." };
  }
  return { ok: true, dailyCostEur: entered, isBriefRate: entered === briefRate };
}

export type TierChoice =
  | { ok: true; aboveRecommendation: boolean }
  | { ok: false; reason: string; status: 400 | 409 };

/**
 * Checks a chosen tier against the band's recommendation: never lower, and a reason is
 * required when it is higher (urgent case). Shared by activation and upgrade.
 */
export function validateTierChoice(input: {
  chosen: CampaignType;
  recommended: CampaignType;
  urgentReason?: string | null;
}): TierChoice {
  if (getTierRank(input.chosen) < getTierRank(input.recommended)) {
    return {
      ok: false,
      status: 409,
      reason: `${getTierRule(input.chosen).channel} is below the recommended ${getTierRule(input.recommended).channel} for this vehicle's age.`,
    };
  }
  const above = isAboveRecommendation(input.chosen, input.recommended);
  if (above && !isValidUrgentReason(input.urgentReason)) {
    return {
      ok: false,
      status: 400,
      reason: `Choosing a tier above the recommendation needs a reason (at least ${URGENT_REASON_MIN_LENGTH} characters).`,
    };
  }
  return { ok: true, aboveRecommendation: above };
}
