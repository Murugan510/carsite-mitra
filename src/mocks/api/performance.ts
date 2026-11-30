import { MockApiError, mockResponse } from "@/lib/mock-api";
import { AGEING_RULES, getCalendarDaysBetween, getCampaignDaysActive } from "@/lib/rules/ageing";
import { aggregateFunnels, computeCampaignFunnel } from "@/lib/rules/funnel";
import { getRoleLabel, isDealershipInScope } from "@/lib/rules/permissions";
import type { Campaign, CampaignType, UserRole } from "@/types/domain";
import type {
  CampaignPerformanceDetail,
  CampaignPerformanceItem,
  ChannelPerformanceRow,
  DealershipPerformanceRow,
  PerformanceOverview,
} from "@/types/performance";

import { getDb, type MockDb } from "../db";

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function saleRate(soldCount: number, denominator: number): number | null {
  if (denominator === 0) return null;
  return Math.round((soldCount / denominator) * 1000) / 10;
}

function getRuleMeta(type: CampaignType) {
  return AGEING_RULES.find((r) => r.action === type);
}

function buildCampaignItem(
  campaign: Campaign,
  db: MockDb,
  now: Date,
  attributedVehicleIds: Set<string>,
): CampaignPerformanceItem | null {
  const vehicle = db.vehicles.find((v) => v.id === campaign.vehicleId);
  if (!vehicle) return null;
  const dealership = db.dealerships.find((d) => d.id === vehicle.dealershipId);
  const rule = getRuleMeta(campaign.type);

  const daysActive = getCampaignDaysActive(campaign, now);

  const daysToSale =
    campaign.status === "stopped" && vehicle.status === "sold"
      ? getCalendarDaysBetween(campaign.activatedAt, campaign.endedAt)
      : null;

  const soldAfterActivation = daysToSale !== null;
  const funnelRecord = db.campaignFunnels.find((f) => f.campaignId === campaign.id);
  const funnel = computeCampaignFunnel({
    campaign,
    vehicle,
    daysActive,
    funnelRecord,
    enquiries: db.enquiries,
    attributedVehicleIds,
    // 120+ budgets can change mid-campaign; spend uses the budget in effect each day.
    budgetChanges: db.campaignHistory
      .filter((h) => h.campaignId === campaign.id && h.type === "budget_changed" && h.toEur !== undefined)
      .map((h) => ({ occurredAt: h.occurredAt, fromEur: h.fromEur ?? null, toEur: h.toEur as number })),
  });

  return {
    campaignId: campaign.id,
    vehicleId: vehicle.id,
    stockReference: vehicle.stockReference,
    make: vehicle.make,
    model: vehicle.model,
    dealershipId: vehicle.dealershipId,
    dealershipName: dealership?.name ?? vehicle.dealershipId,
    type: campaign.type,
    actionLabel: rule?.actionLabel ?? campaign.type,
    channel: rule?.channel ?? "Promotional channel",
    status: campaign.status,
    dailyCostEur: campaign.dailyCostEur,
    activatedAt: campaign.activatedAt,
    endedAt: campaign.endedAt,
    daysActive,
    soldAfterActivation,
    daysToSale,
    funnel,
    hasChannelData: campaign.activatedAt === null || funnelRecord !== undefined,
  };
}

function summarizeGroup(items: CampaignPerformanceItem[]) {
  const active = items.filter((i) => i.status === "active");
  // Upgraded campaigns continue in their successor, so counting them here would count
  // the same vehicle twice in the sale-rate denominator. Their spend still counts.
  // Only campaigns that actually ran count: a failed activation closed without retry never did.
  const completed = items.filter(
    (i) => (i.status === "cancelled" || i.status === "stopped") && i.activatedAt !== null,
  );
  const sold = items.filter((i) => i.soldAfterActivation);
  const denominator = active.length + completed.length;
  const daysToSaleValues = sold
    .map((i) => i.daysToSale)
    .filter((d): d is number => d !== null);

  return {
    activeCampaigns: active.length,
    activeDailySpendEur: active.reduce((sum, i) => sum + (i.dailyCostEur ?? 0), 0),
    completedCampaigns: completed.length,
    soldAfterActivation: sold.length,
    saleRateDenominator: denominator,
    observedSaleRatePct: saleRate(sold.length, denominator),
    averageDaysToSale: average(daysToSaleValues),
    funnel: aggregateFunnels(items.map((i) => i.funnel)),
  };
}

export function buildPerformanceOverview(
  db: MockDb,
  now: Date = new Date(),
  role: UserRole = "dealer_admin",
): PerformanceOverview {
  const attributedVehicleIds = new Set<string>();
  const items = db.campaigns
    .map((c) => buildCampaignItem(c, db, now, attributedVehicleIds))
    .filter(
      (item): item is CampaignPerformanceItem =>
        item !== null && isDealershipInScope(role, item.dealershipId),
    )
    .sort((a, b) => (b.activatedAt ?? "").localeCompare(a.activatedAt ?? ""));

  const groupStats = summarizeGroup(items);

  const byDealership: DealershipPerformanceRow[] = db.dealerships
    .filter((d) => isDealershipInScope(role, d.id))
    .map((d) => {
    const local = items.filter((i) => i.dealershipId === d.id);
    const stats = summarizeGroup(local);
    return {
      dealershipId: d.id,
      dealershipName: d.name,
      activeCampaigns: stats.activeCampaigns,
      activeDailySpendEur: stats.activeDailySpendEur,
      completedCampaigns: stats.completedCampaigns,
      soldAfterActivation: stats.soldAfterActivation,
      observedSaleRatePct: stats.observedSaleRatePct,
      averageDaysToSale: stats.averageDaysToSale,
      funnel: stats.funnel,
    };
  });

  const byChannel: ChannelPerformanceRow[] = AGEING_RULES.filter(
    (r) => r.action !== "standard_monitoring",
  ).map((rule) => {
    const channelItems = items.filter((i) => i.type === rule.action);
    const stats = summarizeGroup(channelItems);
    return {
      channel: rule.channel,
      actionLabel: rule.actionLabel,
      statedDailyCostEur: rule.dailyCostEur,
      totalCampaigns: channelItems.length,
      activeCampaigns: stats.activeCampaigns,
      failedActivations: channelItems.filter((i) => i.status === "activation_failed").length,
      completedCampaigns: stats.completedCampaigns,
      soldAfterActivation: stats.soldAfterActivation,
      observedSaleRatePct: stats.observedSaleRatePct,
      averageDaysToSale: stats.averageDaysToSale,
      funnel: stats.funnel,
    };
  });

  return {
    generatedAt: now.toISOString(),
    summary: {
      totalCampaigns: items.length,
      activeCampaigns: groupStats.activeCampaigns,
      activeDailySpendEur: groupStats.activeDailySpendEur,
      completedCampaigns: groupStats.completedCampaigns,
      soldAfterActivation: groupStats.soldAfterActivation,
      observedSaleRatePct: groupStats.observedSaleRatePct,
      saleRateDenominator: groupStats.saleRateDenominator,
      averageDaysToSale: groupStats.averageDaysToSale,
      campaignsWithoutChannelData: items.filter((i) => !i.hasChannelData).length,
    },
    funnel: groupStats.funnel,
    byDealership,
    byChannel,
    campaigns: items,
  };
}

export function getCampaignPerformanceDetailInDb(
  db: MockDb,
  campaignId: string,
  now: Date = new Date(),
  role: UserRole = "dealer_admin",
): CampaignPerformanceDetail {
  const campaign = db.campaigns.find((c) => c.id === campaignId);
  if (!campaign) {
    throw new MockApiError(`Campaign "${campaignId}" was not found.`, 404);
  }
  const item = buildCampaignItem(campaign, db, now, new Set<string>());
  if (!item) {
    throw new MockApiError(`Vehicle for campaign "${campaignId}" was not found.`, 404);
  }
  if (!isDealershipInScope(role, item.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(role)} does not have access to campaigns at ${item.dealershipName}.`,
      403,
    );
  }

  const history = db.campaignHistory
    .filter((h) => h.campaignId === campaign.id)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  return { item, history };
}

/** Mock handler for `GET /api/performance/campaigns`. */
export function getPerformanceOverview(
  role: UserRole = "dealer_admin",
): Promise<PerformanceOverview> {
  return mockResponse(buildPerformanceOverview(getDb(), new Date(), role));
}
// Per-campaign outcome is served as part of `GET /api/campaigns/{id}` (see campaigns.ts),
// which calls `getCampaignPerformanceDetailInDb`, so the UI has one campaign detail request.
