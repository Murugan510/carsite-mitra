import { AGEING_RULES } from "@/lib/rules/ageing";

const LOCALE = "en-IE";

const eur = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const number = new Intl.NumberFormat(LOCALE);
const date = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit" });

export function formatEur(value: number): string {
  return eur.format(value);
}

/**
 * Daily cost for display.
 * - `noPromotion`: the 0–59 day band (standard listing) has no paid promotion.
 * - `null`: the brief does not specify a cost (e.g. 120+ days). Never guessed.
 */
export function formatDailyCost(
  value: number | null,
  options: { noPromotion?: boolean } = {},
): string {
  if (options.noPromotion) return "No paid promotion";
  // Only the 120+ band has no stated cost; its budget is entered at activation.
  return value === null ? "Budget set at activation" : `${eur.format(value)}/day`;
}

/**
 * A campaign's daily budget, marked by where it came from: the brief's rate (no mark), a
 * custom budget overriding that rate, or an entered budget (escalated: the brief states none).
 */
export function formatCampaignDailyCost(value: number | null, type: string): string {
  const base = formatDailyCost(value);
  if (value === null) return base;
  if (type === "escalated_intervention") return `${base} · entered budget`;
  const briefRate = AGEING_RULES.find((r) => r.action === type)?.dailyCostEur ?? null;
  return briefRate !== null && value !== briefRate ? `${base} · custom budget` : base;
}

export function formatNumber(value: number): string {
  return number.format(value);
}

export function formatDate(value: string | Date): string {
  return date.format(typeof value === "string" ? new Date(value) : value);
}

export function formatTime(value: string | Date): string {
  return time.format(typeof value === "string" ? new Date(value) : value);
}

export function formatDays(value: number): string {
  return `${formatNumber(value)} ${value === 1 ? "day" : "days"}`;
}

export function formatCampaignDuration(days: number | null): string {
  if (days === null) return "N/A";
  if (days === 0) return "Less than 1 day";
  return formatDays(days);
}

const listFormat = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

/** "A", "A and B", "A, B and C". */
export function formatList(items: readonly string[]): string {
  return listFormat.format(items);
}

/**
 * Scope sentence for per-dealership sections, so a role limited to one dealership
 * isn't told it is seeing all three.
 */
export function describeDealershipScope(names: readonly string[]): string {
  return names.length === 1 ? `for ${names[0]} only (your assigned dealership)` : `across ${formatList(names)}`;
}
