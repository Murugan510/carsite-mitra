import { formatCampaignDailyCost, formatDailyCost } from "@/lib/format";
import { getAgeingRuleByCategory, PROMOTION_THRESHOLD_DAYS } from "@/lib/rules/ageing";
import { getTierRule } from "@/lib/rules/campaign-tiers";
import type { VehicleListItem } from "@/types/inventory";

export type RowStatusTone = "neutral" | "attention" | "positive" | "negative" | "muted";

export type RowStatus = { label: string; tone: RowStatusTone };

type RowStatusInput = Pick<
  VehicleListItem,
  "status" | "daysInStock" | "campaignStatus" | "recommendationStatus"
> &
  Partial<Pick<VehicleListItem, "openReviewRequest">>;

/**
 * One status per row instead of separate vehicle / decision / campaign badges.
 * Ordered by what matters most to someone scanning the list; the vehicle page
 * still shows each field separately.
 */
export function getRowStatus(item: RowStatusInput): RowStatus {
  if (item.status === "sold") return { label: "Sold", tone: "muted" };
  if (item.status === "reserved") return { label: "Reserved", tone: "neutral" };
  if (item.campaignStatus === "active") return { label: "Promoting", tone: "positive" };
  if (item.campaignStatus === "activation_failed") {
    return { label: "Activation failed", tone: "negative" };
  }
  // Sales asked Marketing to review it: the decision now sits with Marketing.
  if (item.openReviewRequest) {
    return item.openReviewRequest.urgency === "high"
      ? { label: "Review requested · High", tone: "attention" }
      : { label: "Review requested", tone: "attention" };
  }
  if (item.daysInStock < PROMOTION_THRESHOLD_DAYS) return { label: "Available", tone: "neutral" };
  if (item.recommendationStatus === "rejected") return { label: "Rejected", tone: "muted" };
  if (item.recommendationStatus === "deferred") return { label: "Deferred", tone: "muted" };
  return { label: "Needs decision", tone: "attention" };
}

export type NextAction = {
  /** Short channel label, e.g. "TikTok". */
  label: string;
  /** Stated cost, or null when no cost is shown (e.g. 120+ escalation/upgrade). */
  cost: string | null;
  /** 120+ band: cost and form are not in the brief, so it is handled on the vehicle page. */
  escalation: boolean;
  /** The active campaign is for a lower band; the vehicle page offers the upgrade. */
  upgrade?: boolean;
};

type NextActionInput = Pick<VehicleListItem, "status" | "ageingCategory" | "dailyCostEur"> &
  Partial<
    Pick<
      VehicleListItem,
      "upgradeTo" | "campaignStatus" | "campaignType" | "campaignDailyCostEur" | "retryNeedsBudget"
    >
  >;

/**
 * Compact recommended action for the list: channel plus stated cost on one line.
 * `null` for sold vehicles (out of stock) and reserved ones (a buyer is lined up and
 * activation is blocked), so the list never suggests promoting them.
 */
export function getNextAction(item: NextActionInput): NextAction | null {
  if (item.status === "sold" || item.status === "reserved") return null;
  if (item.upgradeTo) {
    const rule = getAgeingRuleByCategory(item.ageingCategory);
    return {
      label: rule.category === "120+" ? "Upgrade to escalated" : `Upgrade to ${rule.channel}`,
      cost: rule.dailyCostEur === null ? null : formatDailyCost(rule.dailyCostEur),
      escalation: false,
      upgrade: true,
    };
  }
  // A campaign already exists: the next step is about that campaign, not a new activation.
  if (item.campaignStatus === "active") {
    const type = item.campaignType ?? null;
    return {
      label: type ? `Keep promoting · ${getTierRule(type).channel}` : "Keep promoting",
      cost: type
        ? formatCampaignDailyCost(item.campaignDailyCostEur ?? null, type)
        : formatDailyCost(item.campaignDailyCostEur ?? null),
      escalation: false,
    };
  }
  if (item.campaignStatus === "activation_failed") {
    return item.retryNeedsBudget
      ? { label: "Retry activation", cost: "Now 120+: set a budget", escalation: true }
      : { label: "Retry activation", cost: "Previous attempt failed", escalation: false };
  }
  if (item.ageingCategory === "120+") {
    return { label: "Escalate", cost: null, escalation: true };
  }
  if (item.ageingCategory === "0-59") {
    return { label: "Monitor", cost: "No paid promotion", escalation: false };
  }
  return {
    label: getAgeingRuleByCategory(item.ageingCategory).channel,
    cost: formatDailyCost(item.dailyCostEur),
    escalation: false,
  };
}
