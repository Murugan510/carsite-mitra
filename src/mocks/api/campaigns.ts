import { MockApiError, mockResponse } from "@/lib/mock-api";
import { AGEING_RULES, getDaysInStock } from "@/lib/rules/ageing";
import { getRetryBlockReason, retryRequiresBudget } from "@/lib/rules/recommendation";
import {
  canAccessModule,
  getAllowedDealershipIds,
  getRoleLabel,
  isDealershipInScope,
} from "@/lib/rules/permissions";
import type {
  CampaignDetail,
  CampaignListItem,
  CampaignListResponse,
  CampaignQueryParams,
} from "@/types/campaigns";
import type { Campaign, CampaignType, UserRole } from "@/types/domain";

import { getDaysInStockEnd, getDb, getSoldAtByVehicle, type MockDb } from "../db";
import { getCampaignPerformanceDetailInDb } from "./performance";

function getRuleMeta(type: CampaignType) {
  const rule = AGEING_RULES.find((r) => r.action === type);
  return {
    actionLabel: rule?.actionLabel ?? type,
    channel: rule?.channel ?? "Promotional channel",
  };
}

function toCampaignListItem(
  campaign: Campaign,
  db: MockDb,
  now: Date,
): CampaignListItem | null {
  const vehicle = db.vehicles.find((v) => v.id === campaign.vehicleId);
  if (!vehicle) return null;
  const dealership = db.dealerships.find((d) => d.id === vehicle.dealershipId);
  const meta = getRuleMeta(campaign.type);

  return {
    id: campaign.id,
    vehicleId: vehicle.id,
    stockReference: vehicle.stockReference,
    registration: vehicle.registration,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    dealershipId: vehicle.dealershipId,
    dealershipName: dealership?.name ?? vehicle.dealershipId,
    vehicleStatus: vehicle.status,
    daysInStock: getDaysInStock(
      vehicle.dateAdded,
      getDaysInStockEnd(vehicle, getSoldAtByVehicle(db), now),
    ),
    type: campaign.type,
    actionLabel: meta.actionLabel,
    channel: meta.channel,
    dailyCostEur: campaign.dailyCostEur,
    status: campaign.status,
    createdAt: campaign.createdAt,
    activatedAt: campaign.activatedAt,
    endedAt: campaign.endedAt,
    retryBlockedReason:
      campaign.status === "activation_failed"
        ? getRetryBlockReason({
            vehicleStatus: vehicle.status,
            hasOtherActiveCampaign: db.campaigns.some(
              (c) => c.vehicleId === vehicle.id && c.status === "active",
            ),
            recommendationStatus: db.recommendations.find(
              (r) => r.vehicleId === vehicle.id && r.campaignId === campaign.id,
            )?.status,
          })
        : null,
    urgentReason: campaign.urgentReason ?? null,
    interventionNote: campaign.interventionNote ?? null,
    retryNeedsBudget:
      campaign.status === "activation_failed" &&
      retryRequiresBudget(campaign.type, getDaysInStock(vehicle.dateAdded, now)),
  };
}

function compareCampaigns(
  a: CampaignListItem,
  b: CampaignListItem,
  sortBy: CampaignQueryParams["sortBy"],
): number {
  switch (sortBy) {
    case "createdAt":
      return a.createdAt.localeCompare(b.createdAt);
    case "activatedAt":
      return (a.activatedAt ?? "").localeCompare(b.activatedAt ?? "");
    case "dailyCostEur":
      return (a.dailyCostEur ?? -1) - (b.dailyCostEur ?? -1);
    case "daysInStock":
      return a.daysInStock - b.daysInStock;
  }
}

export function queryCampaignsInDb(
  db: MockDb,
  params: CampaignQueryParams,
  now: Date = new Date(),
): CampaignListResponse {
  const role = params.role ?? "dealer_admin";
  if (!canAccessModule(role, "/campaigns")) {
    throw new MockApiError(`${getRoleLabel(role)} does not have access to Campaigns.`, 403);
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

  const allItems = db.campaigns
    .map((c) => toCampaignListItem(c, db, now))
    .filter(
      (item): item is CampaignListItem =>
        item !== null && isDealershipInScope(role, item.dealershipId),
    );

  const summary = {
    total: allItems.length,
    active: allItems.filter((c) => c.status === "active").length,
    activationFailed: allItems.filter((c) => c.status === "activation_failed").length,
    cancelled: allItems.filter((c) => c.status === "cancelled").length,
    stopped: allItems.filter((c) => c.status === "stopped").length,
    upgraded: allItems.filter((c) => c.status === "upgraded").length,
    activeDailySpendEur: allItems
      .filter((c) => c.status === "active")
      .reduce((sum, c) => sum + (c.dailyCostEur ?? 0), 0),
  };

  const search = params.search.trim().toLowerCase();
  const filtered = allItems.filter((item) => {
    if (params.dealershipId && item.dealershipId !== params.dealershipId) return false;
    if (params.status && item.status !== params.status) return false;
    if (params.channel && item.channel !== params.channel) return false;
    if (search) {
      const haystack = `${item.id} ${item.stockReference} ${item.registration} ${item.make} ${item.model} ${item.dealershipName} ${item.actionLabel} ${item.channel}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  const direction = params.sortOrder === "asc" ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    const primary = compareCampaigns(a, b, params.sortBy) * direction;
    return primary !== 0 ? primary : b.createdAt.localeCompare(a.createdAt);
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / params.limit));
  const safePage = Math.max(1, Math.min(params.page, totalPages));
  const start = (safePage - 1) * params.limit;
  const items = sorted.slice(start, start + params.limit);

  const channels = Array.from(
    new Set(
      AGEING_RULES.filter((r) => r.action !== "standard_monitoring").map((r) => r.channel),
    ),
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

export function getCampaignDetailInDb(
  db: MockDb,
  campaignId: string,
  now: Date = new Date(),
  role: UserRole = "dealer_admin",
): CampaignDetail {
  if (!canAccessModule(role, "/campaigns")) {
    throw new MockApiError(`${getRoleLabel(role)} does not have access to Campaigns.`, 403);
  }
  const campaign = db.campaigns.find((c) => c.id === campaignId);
  if (!campaign) {
    throw new MockApiError(`Campaign "${campaignId}" was not found.`, 404);
  }
  const item = toCampaignListItem(campaign, db, now);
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

  // Per-campaign outcome lives on the campaign detail (Insights shows aggregates only).
  const performance = getCampaignPerformanceDetailInDb(db, campaign.id, now, role).item;

  return { item, history, performance };
}

export function getCampaigns(params: CampaignQueryParams): Promise<CampaignListResponse> {
  return mockResponse(queryCampaignsInDb(getDb(), params, new Date()));
}

export function getCampaignDetail(
  campaignId: string,
  role: UserRole = "dealer_admin",
): Promise<CampaignDetail> {
  return mockResponse(getCampaignDetailInDb(getDb(), campaignId, new Date(), role));
}
