import { mockResponse } from "@/lib/mock-api";
import {
  AGEING_RULES,
  getAgeingCategoryLabel,
  getAgeingRule,
  getDaysInStock,
  isInStock,
  requiresAttention,
} from "@/lib/rules/ageing";
import type {
  ActiveCampaignItem,
  AttentionItem,
  DashboardOverview,
  DealershipSummary,
} from "@/types/dashboard";
import type { AgeingCategory, RecommendedAction } from "@/types/domain";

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

/** Backend-side aggregation. Pure: same db + now → same result. */
export function buildDashboardOverview(db: MockDb, now: Date): DashboardOverview {
  const dealershipName = new Map(db.dealerships.map((d) => [d.id, d.name]));
  const activeCampaigns = db.campaigns.filter((c) => c.status === "active");
  const vehiclesWithActiveCampaign = new Set(activeCampaigns.map((c) => c.vehicleId));

  const stock = db.vehicles
    .filter((v) => isInStock(v.status))
    .map((v) => {
      const daysInStock = getDaysInStock(v.dateAdded, now);
      const rule = getAgeingRule(daysInStock);
      return {
        vehicle: v,
        daysInStock,
        rule,
        needsAttention: requiresAttention({
          status: v.status,
          daysInStock,
          hasActiveCampaign: vehiclesWithActiveCampaign.has(v.id),
        }),
      };
    });
  const stockById = new Map(stock.map((s) => [s.vehicle.id, s]));

  const ageingCounts = emptyAgeing();
  for (const s of stock) ageingCounts[s.rule.category]++;

  const dealerships: DealershipSummary[] = db.dealerships.map((d) => {
    const local = stock.filter((s) => s.vehicle.dealershipId === d.id);
    const ageing = emptyAgeing();
    for (const s of local) ageing[s.rule.category]++;
    return {
      id: d.id,
      name: d.name,
      inStock: local.length,
      averageDaysInStock: average(local.map((s) => s.daysInStock)),
      requiringAttention: local.filter((s) => s.needsAttention).length,
      activeCampaigns: local.filter((s) => vehiclesWithActiveCampaign.has(s.vehicle.id)).length,
      ageing,
    };
  });

  const attention = stock.filter((s) => s.needsAttention);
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
      failedActivations: db.campaigns.filter((c) => c.status === "activation_failed").length,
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
export function getDashboardOverview(): Promise<DashboardOverview> {
  return mockResponse(buildDashboardOverview(getDb(), new Date()));
}
