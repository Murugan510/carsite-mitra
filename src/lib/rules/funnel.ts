import type { Campaign, CampaignEnquiry, CampaignFunnelRecord, Vehicle } from "@/types/domain";
import type { CampaignFunnelMetrics } from "@/types/performance";

import { getCalendarDaysBetween } from "./ageing";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export type BudgetChange = { occurredAt: string; fromEur: number | null; toEur: number };

/**
 * Elapsed spend = stated daily cost × billable days (minimum 1).
 * With budget changes (120+ campaigns), each day is charged at the budget in effect on
 * that calendar day; a change applies from the day it was made.
 * `minimumOneDay` is false for an upgraded campaign: its successor is billed from the
 * upgrade day, so a same-day upgrade must not charge that day twice.
 */
export function calculateCampaignSpendEur(
  dailyCostEur: number | null,
  daysActive: number | null,
  activatedAt: string | null,
  budgetChanges: readonly BudgetChange[] = [],
  minimumOneDay = true,
): number {
  if (daysActive === null || !activatedAt) {
    return 0;
  }
  const billableDays = daysActive === 0 && minimumOneDay ? 1 : daysActive;
  if (budgetChanges.length === 0) {
    return dailyCostEur === null ? 0 : billableDays * dailyCostEur;
  }
  const changes = [...budgetChanges].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const effectiveDay = changes.map((c) => getCalendarDaysBetween(activatedAt, c.occurredAt) ?? 0);
  let total = 0;
  for (let day = 0; day < billableDays; day++) {
    let budget = changes[0].fromEur;
    for (let i = 0; i < changes.length; i++) {
      if (effectiveDay[i] <= day) budget = changes[i].toEur;
    }
    total += budget ?? 0;
  }
  return total;
}

export function finalizeFunnelMetrics(input: {
  impressions: number;
  clicks: number;
  pendingEnquiries: number;
  convertedEnquiries: number;
  lostEnquiries: number;
  attributedSales: number;
  campaignSpendEur: number;
  reportingPeriod: string | null;
}): CampaignFunnelMetrics {
  const enquiries = input.pendingEnquiries + input.convertedEnquiries + input.lostEnquiries;
  const resolvedEnquiries = input.convertedEnquiries + input.lostEnquiries;

  return {
    impressions: input.impressions,
    clicks: input.clicks,
    enquiries,
    pendingEnquiries: input.pendingEnquiries,
    convertedEnquiries: input.convertedEnquiries,
    lostEnquiries: input.lostEnquiries,
    resolvedEnquiries,
    attributedSales: input.attributedSales,
    campaignSpendEur: input.campaignSpendEur,
    clickThroughRatePct:
      input.impressions > 0 ? round1((input.clicks / input.impressions) * 100) : null,
    clickToEnquiryRatePct: input.clicks > 0 ? round1((enquiries / input.clicks) * 100) : null,
    resolvedEnquiryConversionPct:
      resolvedEnquiries > 0 ? round1((input.convertedEnquiries / resolvedEnquiries) * 100) : null,
    costPerEnquiryEur: enquiries > 0 ? round2(input.campaignSpendEur / enquiries) : null,
    costPerAttributedSaleEur:
      input.attributedSales > 0 ? round2(input.campaignSpendEur / input.attributedSales) : null,
    reportingPeriod: input.reportingPeriod,
  };
}

/**
 * Computes validated funnel metrics for a single campaign.
 * Enforces:
 * - Only valid enquiries matching campaignId + vehicleId + dealershipId are counted.
 * - Converted enquiries only attribute to a sold vehicle once across `attributedVehicleIds`.
 * - Failed/unactivated campaigns yield zero funnel activity and `null` rates/costs.
 */
export function computeCampaignFunnel(input: {
  campaign: Campaign;
  vehicle: Vehicle;
  daysActive: number | null;
  funnelRecord: CampaignFunnelRecord | undefined;
  enquiries: readonly CampaignEnquiry[];
  attributedVehicleIds: Set<string>;
  budgetChanges?: readonly BudgetChange[];
}): CampaignFunnelMetrics {
  const { campaign, vehicle, daysActive, funnelRecord, enquiries, attributedVehicleIds } = input;
  const spend = calculateCampaignSpendEur(
    campaign.dailyCostEur,
    daysActive,
    campaign.activatedAt,
    input.budgetChanges,
    campaign.status !== "upgraded",
  );

  if (campaign.status === "activation_failed" || !campaign.activatedAt) {
    return finalizeFunnelMetrics({
      impressions: 0,
      clicks: 0,
      pendingEnquiries: 0,
      convertedEnquiries: 0,
      lostEnquiries: 0,
      attributedSales: 0,
      campaignSpendEur: 0,
      reportingPeriod: funnelRecord?.reportingPeriod ?? null,
    });
  }

  let pendingEnquiries = 0;
  let convertedEnquiries = 0;
  let lostEnquiries = 0;
  let attributedSales = 0;

  for (const enq of enquiries) {
    if (
      enq.campaignId !== campaign.id ||
      enq.vehicleId !== vehicle.id ||
      enq.dealershipId !== vehicle.dealershipId
    ) {
      continue;
    }

    if (enq.status === "pending") {
      pendingEnquiries++;
    } else if (enq.status === "lost") {
      lostEnquiries++;
    } else if (enq.status === "converted") {
      const targetVehicleId = enq.attributedVehicleId ?? enq.vehicleId;
      if (
        targetVehicleId === vehicle.id &&
        vehicle.status === "sold" &&
        !attributedVehicleIds.has(targetVehicleId)
      ) {
        attributedVehicleIds.add(targetVehicleId);
        convertedEnquiries++;
        attributedSales++;
      }
    }
  }

  return finalizeFunnelMetrics({
    impressions: Math.max(0, funnelRecord?.impressions ?? 0),
    clicks: Math.max(0, funnelRecord?.clicks ?? 0),
    pendingEnquiries,
    convertedEnquiries,
    lostEnquiries,
    attributedSales,
    campaignSpendEur: spend,
    reportingPeriod: funnelRecord?.reportingPeriod ?? null,
  });
}

export function aggregateFunnels(
  funnels: readonly CampaignFunnelMetrics[],
  reportingPeriod: string | null = null,
): CampaignFunnelMetrics {
  let impressions = 0;
  let clicks = 0;
  let pendingEnquiries = 0;
  let convertedEnquiries = 0;
  let lostEnquiries = 0;
  let attributedSales = 0;
  let campaignSpendEur = 0;

  for (const f of funnels) {
    impressions += f.impressions;
    clicks += f.clicks;
    pendingEnquiries += f.pendingEnquiries;
    convertedEnquiries += f.convertedEnquiries;
    lostEnquiries += f.lostEnquiries;
    attributedSales += f.attributedSales;
    campaignSpendEur += f.campaignSpendEur;
  }

  return finalizeFunnelMetrics({
    impressions,
    clicks,
    pendingEnquiries,
    convertedEnquiries,
    lostEnquiries,
    attributedSales,
    campaignSpendEur,
    reportingPeriod,
  });
}
