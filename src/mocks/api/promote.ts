import { delay, MockApiError } from "@/lib/mock-api";
import {
  AGEING_RULES,
  getAgeingRule,
  getDaysInStock,
  PROMOTION_THRESHOLD_DAYS,
} from "@/lib/rules/ageing";
import { assessOlderModelRisk } from "@/lib/rules/older-model";
import {
  canAccessModule,
  getAllowedDealershipIds,
  getRoleLabel,
  isDealershipInScope,
} from "@/lib/rules/permissions";
import {
  evaluateRecommendationDecision,
  explainVehicleFlag,
  hasPendingFailedActivation,
} from "@/lib/rules/recommendation";
import type { Campaign } from "@/types/domain";
import type { PromoteItem, PromoteQueryParams, PromoteResponse } from "@/types/promote";

import { getDb, type MockDb } from "../db";

function comparePromoteItems(
  a: PromoteItem,
  b: PromoteItem,
  sortBy: PromoteQueryParams["sortBy"],
): number {
  switch (sortBy) {
    case "daysInStock":
      return a.daysInStock - b.daysInStock;
    case "dailyCostEur":
      return (a.dailyCostEur ?? -1) - (b.dailyCostEur ?? -1);
    case "make":
      return `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`);
    case "stockReference":
      return a.stockReference.localeCompare(b.stockReference);
  }
}

/**
 * Pure server-side Promote query.
 * Reuses central ageing, older-model, recommendation, and permission rules.
 * - Denies roles without campaign permissions (e.g. Sales Manager -> 403).
 * - Excludes reserved/sold vehicles and rejected/deferred recommendations.
 */
export function queryPromoteInDb(
  db: MockDb,
  params: PromoteQueryParams,
  now: Date = new Date(),
): PromoteResponse {
  if (!canAccessModule(params.role, "/promote")) {
    throw new MockApiError(`${getRoleLabel(params.role)} does not have access to Promote.`, 403);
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

  const recByVehicle = new Map(db.recommendations.map((r) => [r.vehicleId, r]));
  const campaignsByVehicle = new Map<string, Campaign[]>();
  for (const c of db.campaigns) {
    const list = campaignsByVehicle.get(c.vehicleId) ?? [];
    list.push(c);
    campaignsByVehicle.set(c.vehicleId, list);
  }

  const promoteItems: PromoteItem[] = db.vehicles
    .filter((v) => v.status === "available" && isDealershipInScope(params.role, v.dealershipId))
    .map((v): PromoteItem | null => {
      const daysInStock = getDaysInStock(v.dateAdded, now);
      if (daysInStock < PROMOTION_THRESHOLD_DAYS) return null;

      const rec = recByVehicle.get(v.id);
      if (!rec || rec.status === "rejected" || rec.status === "deferred") {
        return null;
      }

      const rule = getAgeingRule(daysInStock);
      const vehicleCampaigns = (campaignsByVehicle.get(v.id) ?? []).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
      const activeCampaign = vehicleCampaigns.find((c) => c.status === "active");
      const latestCampaign = activeCampaign ?? vehicleCampaigns[0] ?? null;
      const hasActiveCampaign = Boolean(activeCampaign);
      const olderModel = assessOlderModelRisk(v.manufacturingYear, now);

      const canActivate = evaluateRecommendationDecision({
        vehicleStatus: v.status,
        daysInStock,
        hasActiveCampaign,
        recommendationStatus: rec.status,
        decision: "activate",
        role: params.role,
        hasFailedActivation: hasPendingFailedActivation(rec, vehicleCampaigns),
      }).allowed;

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
        dealershipId: v.dealershipId,
        dealershipName: dealershipName.get(v.dealershipId) ?? v.dealershipId,
        vehicleStatus: v.status,
        daysInStock,
        ageingCategory: rule.category,
        recommendedAction: rule.action,
        recommendedActionLabel: rule.actionLabel,
        channel: rule.channel,
        dailyCostEur: rule.dailyCostEur,
        flagExplanation: explainVehicleFlag({
          daysInStock,
          status: v.status,
          hasActiveCampaign,
          recommendationStatus: rec.status,
          hasPreviousCampaigns: vehicleCampaigns.length > 0,
        }),
        recommendationId: rec.id,
        recommendationStatus: rec.status,
        campaignId: latestCampaign?.id ?? null,
        campaignStatus: latestCampaign?.status ?? null,
        canActivate,
      };
    })
    .filter((item): item is PromoteItem => item !== null);

  const summary = {
    totalEligibleVehicles: promoteItems.length,
    readyToPromoteCount: promoteItems.filter((i) => i.canActivate).length,
    activeCampaignsCount: promoteItems.filter((i) => i.campaignStatus === "active").length,
    failedActivationsCount: promoteItems.filter((i) => i.campaignStatus === "activation_failed")
      .length,
    olderModelCount: promoteItems.filter((i) => i.olderModelStatus === "older_model").length,
  };

  const search = params.search.trim().toLowerCase();
  const filtered = promoteItems.filter((item) => {
    if (params.dealershipId && item.dealershipId !== params.dealershipId) return false;
    if (params.ageingCategory && item.ageingCategory !== params.ageingCategory) return false;
    if (params.channel && item.channel !== params.channel) return false;
    if (params.recommendationStatus && item.recommendationStatus !== params.recommendationStatus) {
      return false;
    }
    if (params.olderModel && item.olderModelStatus !== params.olderModel) return false;
    if (search) {
      const haystack = `${item.stockReference} ${item.registration} ${item.make} ${item.model} ${item.dealershipName} ${item.channel} ${item.recommendedActionLabel}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const direction = params.sortOrder === "asc" ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    const primary = comparePromoteItems(a, b, params.sortBy) * direction;
    return primary !== 0 ? primary : a.stockReference.localeCompare(b.stockReference);
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / params.limit));
  const safePage = Math.max(1, Math.min(params.page, totalPages));
  const start = (safePage - 1) * params.limit;
  const items = sorted.slice(start, start + params.limit);

  const channels = AGEING_RULES.filter((r) => r.action !== "standard_monitoring").map(
    (r) => r.channel,
  );

  return {
    items,
    total,
    page: safePage,
    pageSize: params.limit,
    summary,
    facets: {
      dealerships: scopedDealerships,
      channels,
    },
  };
}

export async function getPromoteVehicles(params: PromoteQueryParams): Promise<PromoteResponse> {
  await delay();
  return queryPromoteInDb(getDb(), params, new Date());
}
