import { MockApiError, mockResponse } from "@/lib/mock-api";
import { getAgeingRule, getDaysInStock, requiresAttention } from "@/lib/rules/ageing";
import { assessOlderModelRisk } from "@/lib/rules/older-model";
import {
  canAccessModule,
  getAllowedDealershipIds,
  getRoleLabel,
  isDealershipInScope,
} from "@/lib/rules/permissions";
import type { CampaignStatus, Vehicle } from "@/types/domain";
import type {
  InventoryQueryParams,
  VehicleListItem,
  VehicleListResponse,
} from "@/types/inventory";

import { getDb, type MockDb } from "../db";

export type MarkVehicleSoldResult = {
  vehicle: Vehicle;
  stoppedCampaignIds: string[];
};

function getLatestCampaignStatusByVehicle(db: MockDb): Map<string, CampaignStatus> {
  const latest = new Map<string, { status: CampaignStatus; createdAt: string }>();
  for (const c of db.campaigns) {
    const existing = latest.get(c.vehicleId);
    if (!existing) {
      latest.set(c.vehicleId, { status: c.status, createdAt: c.createdAt });
      continue;
    }
    if (c.status === "active" && existing.status !== "active") {
      latest.set(c.vehicleId, { status: c.status, createdAt: c.createdAt });
    } else if (existing.status !== "active" && c.createdAt >= existing.createdAt) {
      latest.set(c.vehicleId, { status: c.status, createdAt: c.createdAt });
    }
  }
  const result = new Map<string, CampaignStatus>();
  for (const [vehicleId, entry] of latest) {
    result.set(vehicleId, entry.status);
  }
  return result;
}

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
 * Pure server-side inventory query over the complete dataset:
 * enriches derived fields, filters, sorts, and paginates.
 */
export function queryVehiclesInDb(
  db: MockDb,
  params: InventoryQueryParams,
  now: Date = new Date(),
): VehicleListResponse {
  const role = params.role ?? "dealer_admin";
  if (!canAccessModule(role, "/inventory")) {
    throw new MockApiError(`${getRoleLabel(role)} does not have access to the stock list.`, 403);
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
  const activeVehicleIds = new Set(
    db.campaigns.filter((c) => c.status === "active").map((c) => c.vehicleId),
  );
  const campaignStatusByVehicle = getLatestCampaignStatusByVehicle(db);
  const recStatusByVehicle = new Map(db.recommendations.map((r) => [r.vehicleId, r.status]));

  const scopedVehicles = db.vehicles.filter((v) => isDealershipInScope(role, v.dealershipId));

  const enriched: VehicleListItem[] = scopedVehicles.map((v) => {
    const daysInStock = getDaysInStock(v.dateAdded, now);
    const rule = getAgeingRule(daysInStock);
    const hasActiveCampaign = activeVehicleIds.has(v.id);
    const olderModel = assessOlderModelRisk(v.manufacturingYear, now);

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
        recommendationStatus: recStatusByVehicle.get(v.id) ?? null,
      }),
      campaignStatus: campaignStatusByVehicle.get(v.id) ?? null,
    };
  });

  const search = params.search.trim().toLowerCase();
  const filtered = enriched.filter((item) => {
    if (params.dealershipId && item.dealershipId !== params.dealershipId) return false;
    // Default view = current stock (available + reserved); sold vehicles only via the status filter.
    if (params.status ? item.status !== params.status : item.status === "sold") return false;
    if (params.ageingCategory && item.ageingCategory !== params.ageingCategory) return false;
    if (params.olderModel && item.olderModelStatus !== params.olderModel) return false;
    if (params.make && item.make !== params.make) return false;
    if (search) {
      const haystack = `${item.stockReference} ${item.registration} ${item.make} ${item.model} ${item.dealershipName}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const direction = params.sortOrder === "asc" ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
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
    }
  }

  return { vehicle, stoppedCampaignIds };
}
