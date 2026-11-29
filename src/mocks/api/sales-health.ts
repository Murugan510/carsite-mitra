import { delay, MockApiError } from "@/lib/mock-api";
import {
  getAgeingRule,
  getDaysInStock,
  isInStock,
  PROMOTION_THRESHOLD_DAYS,
  requiresAttention,
} from "@/lib/rules/ageing";
import {
  canAccessModule,
  getAllowedDealershipIds,
  getRoleLabel,
  isDealershipInScope,
} from "@/lib/rules/permissions";
import { assessOlderModelRisk } from "@/lib/rules/older-model";
import { explainVehicleFlag } from "@/lib/rules/recommendation";
import type {
  SalesHealthItem,
  SalesHealthQueryParams,
  SalesHealthResponse,
} from "@/types/sales-health";

import { getDb, type MockDb } from "../db";

/**
 * Pure server-side Sales Health query.
 * Enforces role dealership scope (e.g. Sales Manager -> assigned dealerships only)
 * and reuses central ageing & recommendation explanation rules.
 */
export function querySalesHealthInDb(
  db: MockDb,
  params: SalesHealthQueryParams,
  now: Date = new Date(),
): SalesHealthResponse {
  if (!canAccessModule(params.role, "/sales-health")) {
    throw new MockApiError(`${getRoleLabel(params.role)} does not have access to Risks.`, 403);
  }
  if (params.dealershipId && !isDealershipInScope(params.role, params.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(params.role)} does not have access to dealership "${params.dealershipId}".`,
      403,
    );
  }

  const allowedIds = getAllowedDealershipIds(params.role);
  const scopedDealerships = allowedIds
    ? db.dealerships.filter((d) => allowedIds.includes(d.id))
    : [...db.dealerships];
  const dealershipName = new Map(db.dealerships.map((d) => [d.id, d.name]));

  const activeVehicleIds = new Set(
    db.campaigns.filter((c) => c.status === "active").map((c) => c.vehicleId),
  );
  const previousCampaignVehicleIds = new Set(db.campaigns.map((c) => c.vehicleId));
  const recByVehicle = new Map(db.recommendations.map((r) => [r.vehicleId, r]));

  const scopedInStock = db.vehicles.filter(
    (v) => isInStock(v.status) && isDealershipInScope(params.role, v.dealershipId),
  );

  const scopedAtRisk: SalesHealthItem[] = scopedInStock
    .map((v) => {
      const daysInStock = getDaysInStock(v.dateAdded, now);
      if (daysInStock < PROMOTION_THRESHOLD_DAYS) return null;

      const rule = getAgeingRule(daysInStock);
      const hasActiveCampaign = activeVehicleIds.has(v.id);
      const rec = recByVehicle.get(v.id) ?? null;
      const olderModel = assessOlderModelRisk(v.manufacturingYear, now);

      return {
        vehicleId: v.id,
        stockReference: v.stockReference,
        registration: v.registration,
        make: v.make,
        model: v.model,
        year: v.year,
        manufacturingYear: olderModel.manufacturingYear,
        vehicleAgeYears: olderModel.vehicleAgeYears,
        olderModelStatus: olderModel.status,
        olderModelExplanation: olderModel.explanation,
        priceEur: v.priceEur,
        dealershipId: v.dealershipId,
        dealershipName: dealershipName.get(v.dealershipId) ?? v.dealershipId,
        status: v.status,
        daysInStock,
        ageingCategory: rule.category,
        requiresAttention: requiresAttention({
          status: v.status,
          daysInStock,
          hasActiveCampaign,
          recommendationStatus: rec?.status ?? null,
        }),
        flagExplanation: explainVehicleFlag({
          daysInStock,
          status: v.status,
          hasActiveCampaign,
          recommendationStatus: rec?.status ?? null,
          hasPreviousCampaigns: previousCampaignVehicleIds.has(v.id),
        }),
        recommendedAction: rule.action,
        recommendedActionLabel: rule.actionLabel,
        channel: rule.channel,
        dailyCostEur: rule.dailyCostEur,
        recommendationStatus: rec?.status ?? null,
      };
    })
    .filter((item): item is SalesHealthItem => item !== null)
    .sort((a, b) => b.daysInStock - a.daysInStock || a.stockReference.localeCompare(b.stockReference));

  const summary = {
    scopedAtRiskCount: scopedAtRisk.length,
    requiringAttentionCount: scopedAtRisk.filter((i) => i.requiresAttention).length,
    band60to89Count: scopedAtRisk.filter((i) => i.ageingCategory === "60-89").length,
    band90to119Count: scopedAtRisk.filter((i) => i.ageingCategory === "90-119").length,
    band120PlusCount: scopedAtRisk.filter((i) => i.ageingCategory === "120+").length,
    olderModelCount: scopedInStock.filter(
      (v) => assessOlderModelRisk(v.manufacturingYear, now).isOlderModel,
    ).length,
    bothSignalsCount: scopedAtRisk.filter((i) => i.olderModelStatus === "older_model").length,
    assignedDealershipNames: allowedIds ? scopedDealerships.map((d) => d.name) : null,
  };

  const search = params.search.trim().toLowerCase();
  const filtered = scopedAtRisk.filter((item) => {
    if (params.dealershipId && item.dealershipId !== params.dealershipId) return false;
    if (params.ageingCategory && item.ageingCategory !== params.ageingCategory) return false;
    if (params.olderModel && item.olderModelStatus !== params.olderModel) return false;
    if (params.status && item.status !== params.status) return false;
    if (params.recommendationStatus && item.recommendationStatus !== params.recommendationStatus) {
      return false;
    }
    if (search) {
      const haystack = `${item.stockReference} ${item.registration} ${item.make} ${item.model} ${item.dealershipName} ${item.recommendedActionLabel}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / params.limit));
  const safePage = Math.max(1, Math.min(params.page, totalPages));
  const start = (safePage - 1) * params.limit;
  const items = filtered.slice(start, start + params.limit);

  return {
    items,
    total,
    page: safePage,
    pageSize: params.limit,
    summary,
    facets: {
      dealerships: scopedDealerships,
    },
  };
}

export async function getSalesHealth(params: SalesHealthQueryParams): Promise<SalesHealthResponse> {
  await delay();
  return structuredClone(querySalesHealthInDb(getDb(), params, new Date()));
}
