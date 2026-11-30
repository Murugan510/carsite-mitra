import { MockApiError, mockResponse } from "@/lib/mock-api";
import {
  getAgeingRule,
  getDaysInStock,
  isInStock,
  PROMOTION_THRESHOLD_DAYS,
  requiresAttention,
} from "@/lib/rules/ageing";
import { assessOlderModelRisk } from "@/lib/rules/older-model";
import {
  canAccessModule,
  canUseStockView,
  getAllowedDealershipIds,
  getRoleLabel,
  getStockViews,
  isDealershipInScope,
} from "@/lib/rules/permissions";
import {
  evaluateRecommendationDecision,
  getRetryBlockReason,
  getUpgradeTarget,
  hasPendingFailedActivation,
  retryRequiresBudget,
} from "@/lib/rules/recommendation";
import type { Campaign, Vehicle } from "@/types/domain";
import type {
  InventoryQueryParams,
  StockView,
  VehicleListItem,
  VehicleListResponse,
} from "@/types/inventory";

import { getDaysInStockEnd, getDb, getSoldAtByVehicle, type MockDb } from "../db";
import { closeOpenReviewRequest } from "./review-request-lifecycle";

export type MarkVehicleSoldResult = {
  vehicle: Vehicle;
  stoppedCampaignIds: string[];
};

function compareItems(
  a: VehicleListItem,
  b: VehicleListItem,
  sortBy: InventoryQueryParams["sortBy"],
): number {
  switch (sortBy) {
    case "daysInStock":
      return a.daysInStock - b.daysInStock;
    case "priceEur":
      return a.priceEur - b.priceEur;
    case "dateAdded":
      return a.dateAdded.localeCompare(b.dateAdded);
    case "make": {
      const makeCmp = a.make.localeCompare(b.make);
      return makeCmp !== 0 ? makeCmp : a.model.localeCompare(b.model);
    }
    case "stockReference":
      return a.stockReference.localeCompare(b.stockReference);
  }
}

/**
 * Which vehicles belong to each Stock view (before user filters).
 * - all: in stock (sold only when explicitly filtered by status)
 * - at-risk: in stock and past the first promotion threshold (incl. reserved/rejected/deferred)
 * - ready: available, past the threshold, recommendation not rejected/deferred
 *   (same set the former Promote page used)
 */
export function isInStockView(item: VehicleListItem, view: StockView): boolean {
  switch (view) {
    case "all":
      return isInStock(item.status);
    case "at-risk":
      return isInStock(item.status) && item.daysInStock >= PROMOTION_THRESHOLD_DAYS;
    case "ready":
      return (
        item.status === "available" &&
        item.daysInStock >= PROMOTION_THRESHOLD_DAYS &&
        item.recommendationId !== null &&
        item.recommendationStatus !== "rejected" &&
        item.recommendationStatus !== "deferred"
      );
  }
}

/**
 * Pure server-side Stock query over the complete dataset:
 * enforces module, view and dealership access; enriches derived fields
 * (ageing, eligibility for the requesting role); filters by view
 * and criteria; sorts; paginates.
 */
export function queryVehiclesInDb(
  db: MockDb,
  params: InventoryQueryParams,
  now: Date = new Date(),
): VehicleListResponse {
  const role = params.role ?? "dealer_admin";
  const view = params.view ?? "all";
  if (!canAccessModule(role, "/inventory")) {
    throw new MockApiError(`${getRoleLabel(role)} does not have access to the stock list.`, 403);
  }
  if (!canUseStockView(role, view)) {
    throw new MockApiError(`${getRoleLabel(role)} does not have access to this stock view.`, 403);
  }
  if (params.dealershipId && !isDealershipInScope(role, params.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(role)} does not have access to dealership "${params.dealershipId}".`,
      403,
    );
  }

  const allowedIds = getAllowedDealershipIds(role);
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

  const soldAt = getSoldAtByVehicle(db);
  const openRequestByVehicle = new Map(
    db.reviewRequests.filter((r) => r.status === "open").map((r) => [r.vehicleId, r]),
  );
  const scopedVehicles = db.vehicles.filter((v) => isDealershipInScope(role, v.dealershipId));

  const enriched: VehicleListItem[] = scopedVehicles.map((v) => {
    // Sold vehicles: days stop at the sale date.
    const daysInStock = getDaysInStock(v.dateAdded, getDaysInStockEnd(v, soldAt, now));
    const rule = getAgeingRule(daysInStock);
    const olderModel = assessOlderModelRisk(v.manufacturingYear, now);
    const rec = recByVehicle.get(v.id) ?? null;
    const vehicleCampaigns = [...(campaignsByVehicle.get(v.id) ?? [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    const activeCampaign = vehicleCampaigns.find((c) => c.status === "active");
    const latestCampaign = activeCampaign ?? vehicleCampaigns[0] ?? null;
    const hasActiveCampaign = Boolean(activeCampaign);

    return {
      id: v.id,
      stockReference: v.stockReference,
      registration: v.registration,
      make: v.make,
      model: v.model,
      year: v.year,
      manufacturingYear: olderModel.manufacturingYear,
      vehicleAgeYears: olderModel.vehicleAgeYears,
      olderModelStatus: olderModel.status,
      category: v.category,
      mileageKm: v.mileageKm,
      priceEur: v.priceEur,
      dealershipId: v.dealershipId,
      dealershipName: dealershipName.get(v.dealershipId) ?? v.dealershipId,
      status: v.status,
      dateAdded: v.dateAdded,
      daysInStock,
      ageingCategory: rule.category,
      recommendedAction: rule.action,
      recommendedActionLabel: rule.actionLabel,
      dailyCostEur: rule.dailyCostEur,
      requiresAttention: requiresAttention({
        status: v.status,
        daysInStock,
        hasActiveCampaign,
        recommendationStatus: rec?.status ?? null,
      }),
      recommendationId: rec?.id ?? null,
      recommendationStatus: rec?.status ?? null,
      campaignId: latestCampaign?.id ?? null,
      campaignStatus: latestCampaign?.status ?? null,
      campaignType: latestCampaign?.type ?? null,
      campaignDailyCostEur: latestCampaign?.dailyCostEur ?? null,
      openReviewRequest: (() => {
        const req = openRequestByVehicle.get(v.id);
        return req ? { id: req.id, urgency: req.urgency, requestedAt: req.requestedAt } : null;
      })(),
      retryBlockedReason:
        latestCampaign?.status === "activation_failed"
          ? getRetryBlockReason({
              vehicleStatus: v.status,
              hasOtherActiveCampaign: hasActiveCampaign,
              recommendationStatus: rec?.campaignId === latestCampaign.id ? rec.status : null,
            })
          : null,
      retryNeedsBudget:
        latestCampaign?.status === "activation_failed" &&
        retryRequiresBudget(latestCampaign.type, daysInStock),
      upgradeTo:
        activeCampaign && v.status === "available"
          ? getUpgradeTarget(activeCampaign.type, daysInStock)
          : null,
      canActivate: rec
        ? evaluateRecommendationDecision({
            vehicleStatus: v.status,
            daysInStock,
            hasActiveCampaign,
            recommendationStatus: rec.status,
            decision: "activate",
            role,
            hasFailedActivation: hasPendingFailedActivation(rec, vehicleCampaigns),
          }).allowed
        : false,
    };
  });

  const viewCounts: Record<StockView, number> = {
    all: enriched.filter((i) => isInStockView(i, "all")).length,
    "at-risk": enriched.filter((i) => isInStockView(i, "at-risk")).length,
    ready: enriched.filter((i) => isInStockView(i, "ready")).length,
  };

  const search = params.search.trim().toLowerCase();
  const filtered = enriched.filter((item) => {
    // Sold vehicles are outside every view; the "all" view exposes them only via status=sold.
    if (view === "all" && params.status === "sold") {
      if (item.status !== "sold") return false;
    } else {
      if (!isInStockView(item, view)) return false;
      if (params.status && item.status !== params.status) return false;
    }
    if (params.dealershipId && item.dealershipId !== params.dealershipId) return false;
    if (params.ageingCategory && item.ageingCategory !== params.ageingCategory) return false;
    if (params.recommendationStatus && item.recommendationStatus !== params.recommendationStatus) {
      return false;
    }
    if (params.olderModel && item.olderModelStatus !== params.olderModel) return false;
    if (params.make && item.make !== params.make) return false;
    if (search) {
      const haystack = `${item.stockReference} ${item.registration} ${item.make} ${item.model} ${item.dealershipName}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const direction = params.sortOrder === "asc" ? 1 : -1;
  // Ready to promote: vehicles Sales asked Marketing to review come first (high urgency
  // first), then the chosen sort. Decided with the user instead of a separate queue.
  const requestRank = (i: VehicleListItem) =>
    !i.openReviewRequest ? 0 : i.openReviewRequest.urgency === "high" ? 2 : 1;
  const sorted = [...filtered].sort((a, b) => {
    if (view === "ready") {
      const byRequest = requestRank(b) - requestRank(a);
      if (byRequest !== 0) return byRequest;
    }
    const primary = compareItems(a, b, params.sortBy) * direction;
    return primary !== 0 ? primary : a.stockReference.localeCompare(b.stockReference);
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / params.limit));
  const safePage = Math.max(1, Math.min(params.page, totalPages));
  const start = (safePage - 1) * params.limit;
  const items = sorted.slice(start, start + params.limit);

  const makes = Array.from(new Set(scopedVehicles.map((v) => v.make))).sort((a, b) =>
    a.localeCompare(b),
  );

  return {
    items,
    total,
    page: safePage,
    pageSize: params.limit,
    facets: {
      dealerships: scopedDealerships,
      makes,
      views: [...getStockViews(role)],
      viewCounts,
    },
  };
}

/** Mock handler for `GET /api/vehicles`. */
export function getVehicles(params: InventoryQueryParams): Promise<VehicleListResponse> {
  return mockResponse(queryVehiclesInDb(getDb(), params, new Date()));
}

/**
 * Pure mock-DB transition for marking a vehicle as sold.
 * Updates the vehicle, appends an InventoryHistoryRecord, and explicitly stops
 * any active campaigns for that vehicle with an append-only CampaignHistoryRecord.
 */
export function markVehicleSoldInDb(
  db: MockDb,
  vehicleId: string,
  now: Date = new Date(),
): MarkVehicleSoldResult {
  const vehicle = db.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) {
    throw new MockApiError(`Vehicle ${vehicleId} not found`, 404);
  }
  if (vehicle.status === "sold") {
    throw new MockApiError(`Vehicle ${vehicle.stockReference} is already sold`, 409);
  }

  const nowIso = now.toISOString();
  const previousStatus = vehicle.status;
  vehicle.status = "sold";

  db.inventoryHistory.push({
    id: `ih-${vehicle.id}-${db.inventoryHistory.length + 1}`,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "status_changed",
    from: previousStatus,
    to: "sold",
  });

  const stoppedCampaignIds: string[] = [];
  for (const campaign of db.campaigns) {
    if (campaign.vehicleId === vehicle.id && campaign.status === "active") {
      campaign.status = "stopped";
      campaign.endedAt = nowIso;
      stoppedCampaignIds.push(campaign.id);

      db.campaignHistory.push({
        id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
        campaignId: campaign.id,
        vehicleId: vehicle.id,
        occurredAt: nowIso,
        type: "stopped",
        note: "Stopped automatically when vehicle was sold",
      });
    } else if (campaign.vehicleId === vehicle.id && campaign.status === "activation_failed") {
      // A failed activation can no longer be retried once sold; close it so it stops
      // counting as an open failure (it never ran, so it has no spend or outcome).
      campaign.status = "cancelled";
      campaign.endedAt = nowIso;
      db.campaignHistory.push({
        id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
        campaignId: campaign.id,
        vehicleId: vehicle.id,
        occurredAt: nowIso,
        type: "cancelled",
        note: "Closed automatically: vehicle sold before the failed activation was retried",
      });
    }
  }

  closeOpenReviewRequest(
    db,
    { vehicleId: vehicle.id, status: "withdrawn", role: null, note: "Vehicle sold" },
    now,
  );

  return { vehicle, stoppedCampaignIds };
}
