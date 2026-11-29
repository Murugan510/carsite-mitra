import type {
  AgeingCategory,
  CampaignStatus,
  IsoDate,
  RecommendedAction,
  VehicleStatus,
} from "@/types/domain";

export type AgeingRule = {
  category: AgeingCategory;
  minDays: number;
  /** Inclusive upper bound; `null` = open-ended. */
  maxDays: number | null;
  action: RecommendedAction;
  actionLabel: string;
  channel: string;
  /** `null` = the brief does not specify a cost. Never substitute a guess. */
  dailyCostEur: number | null;
};

/**
 * Illustrative campaign rules from the case-study brief (§3). This is the single
 * source of thresholds and stated costs. Ordered by `minDays` ascending.
 */
export const AGEING_RULES: readonly AgeingRule[] = [
  {
    category: "0-59",
    minDays: 0,
    maxDays: 59,
    action: "standard_monitoring",
    actionLabel: "Standard listing and monitoring",
    channel: "Core listing",
    dailyCostEur: null,
  },
  {
    category: "60-89",
    minDays: 60,
    maxDays: 89,
    action: "social_media_promotion",
    actionLabel: "Social media promotion",
    channel: "Social media",
    dailyCostEur: 50,
  },
  {
    category: "90-119",
    minDays: 90,
    maxDays: 119,
    action: "enhanced_tiktok_promotion",
    actionLabel: "Enhanced TikTok promotion",
    channel: "TikTok",
    dailyCostEur: 100,
  },
  {
    category: "120+",
    minDays: 120,
    maxDays: null,
    action: "escalated_intervention",
    actionLabel: "Priority Marketing Intervention",
    channel: "Escalated multi-channel",
    dailyCostEur: null,
  },
];

export const PRIORITY_INTERVENTION_DESCRIPTION =
  "Requires management review and a tailored promotional strategy.";

export function getAgeingActionDescription(category: AgeingCategory): string | null {
  return category === "120+" ? PRIORITY_INTERVENTION_DESCRIPTION : null;
}

/** First threshold at which a promotion is recommended. */
export const PROMOTION_THRESHOLD_DAYS = 60;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Local calendar date of `date` as `YYYY-MM-DD`. */
export function toIsoDate(date: Date): IsoDate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isoDateToUtcMs(isoDate: IsoDate): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole calendar days from `dateAdded` to `now`'s local date. Never negative. */
export function getDaysInStock(dateAdded: IsoDate, now: Date): number {
  const diff = isoDateToUtcMs(toIsoDate(now)) - isoDateToUtcMs(dateAdded);
  return Math.max(0, Math.round(diff / MS_PER_DAY));
}

/** Parses a timestamp safely, returning `null` for missing or invalid values. */
export function parseValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Calendar days between two timestamps in local calendar-day semantics.
 * Returns `null` if either timestamp is missing/invalid, and clamps to `>= 0`.
 */
export function getCalendarDaysBetween(
  start: string | Date | null | undefined,
  end: string | Date | null | undefined,
): number | null {
  const startDate = parseValidDate(start);
  const endDate = parseValidDate(end);
  if (!startDate || !endDate) return null;
  const diff = isoDateToUtcMs(toIsoDate(endDate)) - isoDateToUtcMs(toIsoDate(startDate));
  return Math.max(0, Math.round(diff / MS_PER_DAY));
}

/**
 * Computes campaign active duration in calendar days:
 * - active: `now - activatedAt`
 * - cancelled / stopped: `endedAt - activatedAt`
 * - activation_failed or missing/invalid timestamps: `null`
 */
export function getCampaignDaysActive(
  campaign: { status: CampaignStatus; activatedAt: string | null; endedAt: string | null },
  now: Date = new Date(),
): number | null {
  if (campaign.status === "activation_failed" || !campaign.activatedAt) {
    return null;
  }
  if (campaign.status === "active") {
    return getCalendarDaysBetween(campaign.activatedAt, now);
  }
  return getCalendarDaysBetween(campaign.activatedAt, campaign.endedAt);
}

export function getAgeingRule(daysInStock: number): AgeingRule {
  for (let i = AGEING_RULES.length - 1; i >= 0; i--) {
    if (daysInStock >= AGEING_RULES[i].minDays) return AGEING_RULES[i];
  }
  return AGEING_RULES[0];
}

export function getAgeingRuleByCategory(category: AgeingCategory): AgeingRule {
  const rule = AGEING_RULES.find((r) => r.category === category);
  if (!rule) throw new Error(`Unknown ageing category: ${category}`);
  return rule;
}

export function getAgeingCategoryLabel(category: AgeingCategory): string {
  return category === "120+" ? "120+ days" : `${category.replace("-", "–")} days`;
}

/** Assumption: "in stock" = not sold. */
export function isInStock(status: VehicleStatus): boolean {
  return status !== "sold";
}

/**
 * An available in-stock vehicle requires promotional attention when a promotion
 * threshold applies (60+ days) and it has no active campaign. Reserved vehicles
 * are excluded because campaign activation is blocked while reserved.
 */
export function requiresAttention(input: {
  status: VehicleStatus;
  daysInStock: number;
  hasActiveCampaign: boolean;
}): boolean {
  return (
    input.status === "available" &&
    input.daysInStock >= PROMOTION_THRESHOLD_DAYS &&
    !input.hasActiveCampaign
  );
}
