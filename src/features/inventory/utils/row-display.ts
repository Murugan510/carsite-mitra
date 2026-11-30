import { formatDailyCost } from "@/lib/format";
import { getAgeingRuleByCategory, PROMOTION_THRESHOLD_DAYS } from "@/lib/rules/ageing";
import type { VehicleListItem } from "@/types/inventory";

export type RowStatusTone = "neutral" | "attention" | "positive" | "negative" | "muted";

export type RowStatus = { label: string; tone: RowStatusTone };

type RowStatusInput = Pick<
  VehicleListItem,
  "status" | "daysInStock" | "campaignStatus" | "recommendationStatus"
>;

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
  if (item.daysInStock < PROMOTION_THRESHOLD_DAYS) return { label: "Available", tone: "neutral" };
  if (item.recommendationStatus === "rejected") return { label: "Rejected", tone: "muted" };
  if (item.recommendationStatus === "deferred") return { label: "Deferred", tone: "muted" };
  return { label: "Needs decision", tone: "attention" };
}

export type NextAction = {
  /** Short channel label, e.g. "TikTok". */
  label: string;
  /** Stated cost, or why there is none. */
  cost: string;
  /** 120+ band: cost and form are not in the brief, so it is handled on the vehicle page. */
  escalation: boolean;
};

type NextActionInput = Pick<VehicleListItem, "ageingCategory" | "dailyCostEur">;

/** Compact recommended action for the list: channel plus stated cost on one line. */
export function getNextAction(item: NextActionInput): NextAction {
  if (item.ageingCategory === "120+") {
    return { label: "Escalate", cost: "Cost not set", escalation: true };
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
