import { mockResponse } from "@/lib/mock-api";
import {
  AGEING_RULES,
  getAgeingCategoryLabel,
  getAgeingRule,
  getDaysInStock,
  isInStock,
  PROMOTION_THRESHOLD_DAYS,
  requiresAttention,
} from "@/lib/rules/ageing";
import { assessOlderModelRisk } from "@/lib/rules/older-model";
import { isDealershipInScope } from "@/lib/rules/permissions";
import type {
  ActiveCampaignItem,
  AttentionItem,
  DashboardOverview,
  DealershipSummary,
} from "@/types/dashboard";
import type { AgeingCategory, RecommendedAction, UserRole } from "@/types/domain";

import { getDb, type MockDb } from "../db";

const QUEUE_LIMIT = 6;

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function emptyAgeing(): Record<AgeingCategory, number> {
  return { "0-59": 0, "60-89": 0, "90-119": 0, "120+": 0 };
}

const actionLabel = (action: RecommendedAction) =>
  AGEING_RULES.find((r) => r.action === action)?.actionLabel ?? action;

/** Backend-side aggregation. Pure: same db + now + role → same result. */
export function buildDashboardOverview(
  db: MockDb,
  now: Date,
  role: UserRole = "dealer_admin",
): DashboardOverview {
  const scopedDealerships = db.dealerships.filter((d) => isDealershipInScope(role, d.id));
  const dealershipName = new Map(scopedDealerships.map((d) => [d.id, d.name]));
  const stock = db.vehicles
    .filter((v) => isInStock(v.status) && isDealershipInScope(role, v.dealershipId))
    .map((v) => {
      const daysInStock = getDaysInStock(v.dateAdded, now);
      const rule = getAgeingRule(daysInStock);
      return {
        vehicle: v,
        daysInStock,
        rule,
      };
    });
  const stockById = new Map(stock.map((s) => [s.vehicle.id, s]));

  // Only campaigns on in-stock vehicles are included so group totals, dealership
  // counts, daily spend and the active-campaigns list stay consistent even if a
  // vehicle is sold while a campaign record is still marked active.
  const activeCampaigns = db.campaigns.filter(
    (c) => c.status === "active" && stockById.has(c.vehicleId),
  );
  const vehiclesWithActiveCampaign = new Set(activeCampaigns.map((c) => c.vehicleId));
  const recStatusByVehicle = new Map(db.recommendations.map((r) => [r.vehicleId, r.status]));

  const stockWithAttention = stock.map((s) => ({
    ...s,
    needsAttention: requiresAttention({
      status: s.vehicle.status,
      daysInStock: s.daysInStock,
      hasActiveCampaign: vehiclesWithActiveCampaign.has(s.vehicle.id),
      recommendationStatus: recStatusByVehicle.get(s.vehicle.id) ?? null,
    }),
  }));

  const ageingCounts = emptyAgeing();
  for (const s of stockWithAttention) ageingCounts[s.rule.category]++;

  const activeCampaignsByDealership = new Map<string, number>();
  for (const c of activeCampaigns) {
    const s = stockById.get(c.vehicleId);
    if (!s) continue;
    const dId = s.vehicle.dealershipId;
    activeCampaignsByDealership.set(dId, (activeCampaignsByDealership.get(dId) ?? 0) + 1);
  }

  const dealerships: DealershipSummary[] = scopedDealerships.map((d) => {
    const local = stockWithAttention.filter((s) => s.vehicle.dealershipId === d.id);
    const ageing = emptyAgeing();
    for (const s of local) ageing[s.rule.category]++;
    return {
      id: d.id,
      name: d.name,
      inStock: local.length,
      averageDaysInStock: average(local.map((s) => s.daysInStock)),
      requiringAttention: local.filter((s) => s.needsAttention).length,
      activeCampaigns: activeCampaignsByDealership.get(d.id) ?? 0,
      ageing,
    };
  });

  const attention = stockWithAttention.filter((s) => s.needsAttention);
  const attentionQueue: AttentionItem[] = attention
    .sort((a, b) => b.daysInStock - a.daysInStock)
    .slice(0, QUEUE_LIMIT)
    .map(({ vehicle: v, daysInStock, rule }) => ({
      vehicleId: v.id,
      stockReference: v.stockReference,
      make: v.make,
      model: v.model,
      dealershipName: dealershipName.get(v.dealershipId) ?? v.dealershipId,
      status: v.status,
      daysInStock,
      ageingCategory: rule.category,
      recommendedActionLabel: rule.actionLabel,
      dailyCostEur: rule.dailyCostEur,
    }));

  const activeCampaignItems: ActiveCampaignItem[] = activeCampaigns
    .flatMap((c) => {
      const s = stockById.get(c.vehicleId);
      if (!s || !c.activatedAt) return [];
      return [
        {
          campaignId: c.id,
          vehicleId: c.vehicleId,
          stockReference: s.vehicle.stockReference,
          make: s.vehicle.make,
          model: s.vehicle.model,
          dealershipName: dealershipName.get(s.vehicle.dealershipId) ?? s.vehicle.dealershipId,
          campaignLabel: actionLabel(c.type),
          dailyCostEur: c.dailyCostEur,
          activatedAt: c.activatedAt,
          daysInStock: s.daysInStock,
        },
      ];
    })
    .sort((a, b) => b.activatedAt.localeCompare(a.activatedAt))
    .slice(0, QUEUE_LIMIT);

  return {
    generatedAt: now.toISOString(),
    totals: {
      inStock: stock.length,
      available: stock.filter((s) => s.vehicle.status === "available").length,
      reserved: stock.filter((s) => s.vehicle.status === "reserved").length,
      averageDaysInStock: average(stock.map((s) => s.daysInStock)),
      requiringAttention: attention.length,
      activeCampaigns: activeCampaigns.length,
      activeCampaignDailySpendEur: activeCampaigns.reduce((sum, c) => sum + (c.dailyCostEur ?? 0), 0),
      failedActivations: db.campaigns.filter(
        (c) => c.status === "activation_failed" && stockById.has(c.vehicleId),
      ).length,
      olderModelCount: stock.filter(
        (s) => assessOlderModelRisk(s.vehicle.manufacturingYear, now).isOlderModel,
      ).length,
      reservedBlockedCount: stockWithAttention.filter(
        (s) =>
          s.vehicle.status === "reserved" &&
          s.daysInStock >= PROMOTION_THRESHOLD_DAYS &&
          !vehiclesWithActiveCampaign.has(s.vehicle.id),
      ).length,
    },
    ageing: AGEING_RULES.map((rule) => ({
      category: rule.category,
      label: getAgeingCategoryLabel(rule.category),
      actionLabel: rule.actionLabel,
      dailyCostEur: rule.dailyCostEur,
      count: ageingCounts[rule.category],
    })),
    dealerships,
    attentionQueue,
    activeCampaigns: activeCampaignItems,
  };
}

/** Mock handler for `GET /api/dashboard/overview`. */
export function getDashboardOverview(role: UserRole = "dealer_admin"): Promise<DashboardOverview> {
  return mockResponse(buildDashboardOverview(getDb(), new Date(), role));
}
