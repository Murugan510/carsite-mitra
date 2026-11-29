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

/** Daily cost for display. `null` means cost is not yet determined. */
export function formatDailyCost(value: number | null): string {
  return value === null ? "Cost to be determined" : `${eur.format(value)}/day`;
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
