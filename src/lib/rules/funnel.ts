import type { Campaign, CampaignEnquiry, CampaignFunnelRecord, Vehicle } from "@/types/domain";
import type { CampaignFunnelMetrics } from "@/types/performance";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateCampaignSpendEur(
  dailyCostEur: number | null,
  daysActive: number | null,
  activatedAt: string | null,
): number {
  if (dailyCostEur === null || daysActive === null || !activatedAt) {
    return 0;
  }
  const billableDays = daysActive === 0 ? 1 : daysActive;
  return billableDays * dailyCostEur;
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
}): CampaignFunnelMetrics {
  const { campaign, vehicle, daysActive, funnelRecord, enquiries, attributedVehicleIds } = input;
  const spend = calculateCampaignSpendEur(campaign.dailyCostEur, daysActive, campaign.activatedAt);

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
