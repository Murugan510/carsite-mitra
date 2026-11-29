import { delay, MockApiError, mockResponse } from "@/lib/mock-api";
import { getAgeingRule, getDaysInStock } from "@/lib/rules/ageing";
import { assessOlderModelRisk } from "@/lib/rules/older-model";
import {
  canRetryOrCancelCampaign,
  getRoleLabel,
  isDealershipInScope,
  ROLE_PERMISSIONS,
} from "@/lib/rules/permissions";
import {
  evaluateRecommendationDecision,
  explainVehicleFlag,
  hasPendingFailedActivation,
} from "@/lib/rules/recommendation";
import type { Campaign, UserRole, VehicleStatus } from "@/types/domain";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  RetryCampaignInput,
  VehicleDetail,
} from "@/types/vehicle-detail";

import { getDb, type MockDb } from "../db";
import { markVehicleSoldInDb } from "./vehicles";

export function getVehicleDetailInDb(
  db: MockDb,
  vehicleId: string,
  now: Date = new Date(),
  role: UserRole = "dealer_admin",
): VehicleDetail {
  const vehicle = db.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) {
    throw new MockApiError(`Vehicle "${vehicleId}" was not found.`, 404);
  }

  const dealership = db.dealerships.find((d) => d.id === vehicle.dealershipId) ?? {
    id: vehicle.dealershipId,
    name: vehicle.dealershipId,
    city: "Bengaluru",
  };

  if (!isDealershipInScope(role, vehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(role)} does not have access to vehicles at ${dealership.name}.`,
      403,
    );
  }

  const daysInStock = getDaysInStock(vehicle.dateAdded, now);
  const rule = getAgeingRule(daysInStock);

  const campaigns = db.campaigns
    .filter((c) => c.vehicleId === vehicle.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const hasActiveCampaign = campaigns.some((c) => c.status === "active");
  const recommendation = db.recommendations.find((r) => r.vehicleId === vehicle.id) ?? null;

  const inventoryHistory = db.inventoryHistory
    .filter((h) => h.vehicleId === vehicle.id)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const campaignHistory = db.campaignHistory
    .filter((h) => h.vehicleId === vehicle.id)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  return {
    vehicle,
    dealership,
    daysInStock,
    rule,
    olderModel: assessOlderModelRisk(vehicle.manufacturingYear, now),
    flagExplanation: explainVehicleFlag({
      daysInStock,
      status: vehicle.status,
      hasActiveCampaign,
      recommendationStatus: recommendation?.status ?? null,
      hasPreviousCampaigns: campaigns.length > 0,
    }),
    recommendation,
    campaigns,
    inventoryHistory,
    campaignHistory,
  };
}

export function decideRecommendationInDb(
  db: MockDb,
  input: DecideRecommendationInput,
  now: Date = new Date(),
): VehicleDetail {
  const vehicle = db.vehicles.find((v) => v.id === input.vehicleId);
  if (!vehicle) {
    throw new MockApiError(`Vehicle "${input.vehicleId}" was not found.`, 404);
  }
  if (!isDealershipInScope(input.role, vehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have access to this dealership's vehicles.`,
      403,
    );
  }

  const recommendation = db.recommendations.find(
    (r) => r.id === input.recommendationId && r.vehicleId === input.vehicleId,
  );
  if (!recommendation) {
    throw new MockApiError(`Recommendation "${input.recommendationId}" was not found.`, 404);
  }

  // Idempotency guard prevents duplicate campaign creation on retried requests.
  if (input.idempotencyKey && db.processedIdempotencyKeys.includes(input.idempotencyKey)) {
    return getVehicleDetailInDb(db, input.vehicleId, now);
  }

  const daysInStock = getDaysInStock(vehicle.dateAdded, now);
  const hasActiveCampaign = db.campaigns.some(
    (c) => c.vehicleId === vehicle.id && c.status === "active",
  );

  const eligibility = evaluateRecommendationDecision({
    vehicleStatus: vehicle.status,
    daysInStock,
    hasActiveCampaign,
    recommendationStatus: recommendation.status,
    decision: input.decision,
    role: input.role,
    hasFailedActivation: hasPendingFailedActivation(recommendation, db.campaigns),
  });

  if (!eligibility.allowed) {
    throw new MockApiError(
      eligibility.reason ?? "Action is not permitted.",
      eligibility.errorStatus ?? 409,
    );
  }

  if (input.idempotencyKey) {
    db.processedIdempotencyKeys.push(input.idempotencyKey);
  }

  const nowIso = now.toISOString();

  if (input.decision === "activate") {
    const rule = getAgeingRule(daysInStock);
    const campaignId = `cmp-${String(db.campaigns.length + 1).padStart(3, "0")}`;
    const newCampaign: Campaign = {
      id: campaignId,
      vehicleId: vehicle.id,
      type: recommendation.action,
      dailyCostEur: rule.dailyCostEur,
      status: input.simulateFailure ? "activation_failed" : "active",
      createdAt: nowIso,
      activatedAt: input.simulateFailure ? null : nowIso,
      endedAt: null,
    };

    db.campaigns.push(newCampaign);
    db.campaignHistory.push({
      id: `ch-${campaignId}-${db.campaignHistory.length + 1}`,
      campaignId,
      vehicleId: vehicle.id,
      occurredAt: nowIso,
      type: "activation_requested",
      note: `Requested by ${getRoleLabel(input.role)}`,
    });

    if (input.simulateFailure) {
      db.campaignHistory.push({
        id: `ch-${campaignId}-${db.campaignHistory.length + 1}`,
        campaignId,
        vehicleId: vehicle.id,
        occurredAt: nowIso,
        type: "activation_failed",
        note: "Simulated channel activation failure (demo scenario)",
      });
      recommendation.campaignId = campaignId;
      throw new MockApiError(
        "Campaign activation failed at the promotional channel. You can retry activation.",
        503,
      );
    }

    db.campaignHistory.push({
      id: `ch-${campaignId}-${db.campaignHistory.length + 1}`,
      campaignId,
      vehicleId: vehicle.id,
      occurredAt: nowIso,
      type: "activated",
      note: input.note?.trim() || undefined,
    });

    recommendation.status = "activated";
    recommendation.decidedAt = nowIso;
    recommendation.decidedByRole = input.role;
    recommendation.decisionNote = input.note?.trim() || null;
    recommendation.campaignId = campaignId;
  } else {
    recommendation.status = input.decision === "reject" ? "rejected" : "deferred";
    recommendation.decidedAt = nowIso;
    recommendation.decidedByRole = input.role;
    recommendation.decisionNote = input.note?.trim() || null;
  }

  return getVehicleDetailInDb(db, input.vehicleId, now);
}

export function retryCampaignInDb(
  db: MockDb,
  input: RetryCampaignInput,
  now: Date = new Date(),
): VehicleDetail {
  if (!canRetryOrCancelCampaign(input.role)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have permission to retry campaigns.`,
      403,
    );
  }

  const campaign = db.campaigns.find((c) => c.id === input.campaignId);
  if (!campaign) {
    throw new MockApiError(`Campaign "${input.campaignId}" was not found.`, 404);
  }
  const campaignVehicle = db.vehicles.find((v) => v.id === campaign.vehicleId);
  if (campaignVehicle && !isDealershipInScope(input.role, campaignVehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have access to this dealership's campaigns.`,
      403,
    );
  }
  if (campaign.status !== "activation_failed") {
    throw new MockApiError("Only failed campaign activations can be retried.", 409);
  }

  const vehicle = db.vehicles.find((v) => v.id === campaign.vehicleId);
  if (!vehicle) {
    throw new MockApiError(`Vehicle "${campaign.vehicleId}" was not found.`, 404);
  }
  if (!isDealershipInScope(input.role, vehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have access to this dealership's campaigns.`,
      403,
    );
  }
  if (vehicle.status === "sold") {
    throw new MockApiError("Cannot retry campaign: the vehicle has been sold.", 409);
  }
  if (vehicle.status === "reserved") {
    throw new MockApiError(
      "Cannot retry campaign while the vehicle is reserved for a buyer.",
      409,
    );
  }
  if (db.campaigns.some((c) => c.vehicleId === vehicle.id && c.status === "active")) {
    throw new MockApiError("Another campaign is already active for this vehicle.", 409);
  }

  const nowIso = now.toISOString();
  db.campaignHistory.push({
    id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
    campaignId: campaign.id,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "activation_requested",
    note: `Retry requested by ${getRoleLabel(input.role)}`,
  });

  if (input.simulateFailure) {
    db.campaignHistory.push({
      id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
      campaignId: campaign.id,
      vehicleId: vehicle.id,
      occurredAt: nowIso,
      type: "activation_failed",
      note: "Simulated retry failure (demo scenario)",
    });
    throw new MockApiError("Campaign retry failed at the promotional channel.", 503);
  }

  campaign.status = "active";
  campaign.activatedAt = nowIso;
  db.campaignHistory.push({
    id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
    campaignId: campaign.id,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "activated",
  });

  const rec = db.recommendations.find((r) => r.vehicleId === vehicle.id);
  if (rec) {
    rec.status = "activated";
    rec.decidedAt = nowIso;
    rec.decidedByRole = input.role;
    rec.campaignId = campaign.id;
  }

  return getVehicleDetailInDb(db, vehicle.id, now);
}

export function cancelCampaignInDb(
  db: MockDb,
  input: CancelCampaignInput,
  now: Date = new Date(),
): VehicleDetail {
  if (!canRetryOrCancelCampaign(input.role)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have permission to cancel campaigns.`,
      403,
    );
  }

  const campaign = db.campaigns.find((c) => c.id === input.campaignId);
  if (!campaign) {
    throw new MockApiError(`Campaign "${input.campaignId}" was not found.`, 404);
  }
  const campaignVehicle = db.vehicles.find((v) => v.id === campaign.vehicleId);
  if (campaignVehicle && !isDealershipInScope(input.role, campaignVehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have access to this dealership's campaigns.`,
      403,
    );
  }
  if (campaign.status !== "active") {
    throw new MockApiError("Only active campaigns can be cancelled.", 409);
  }

  const nowIso = now.toISOString();
  campaign.status = "cancelled";
  campaign.endedAt = nowIso;

  db.campaignHistory.push({
    id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
    campaignId: campaign.id,
    vehicleId: campaign.vehicleId,
    occurredAt: nowIso,
    type: "cancelled",
    note: `Cancelled by ${getRoleLabel(input.role)}`,
  });

  // Return linked recommendation to pending review so the vehicle can be re-evaluated.
  const rec = db.recommendations.find(
    (r) => r.vehicleId === campaign.vehicleId && r.campaignId === campaign.id,
  );
  if (rec && rec.status === "activated") {
    rec.status = "pending";
  }

  return getVehicleDetailInDb(db, campaign.vehicleId, now);
}

/**
 * Demo-only status transition helper to exercise reserved/sold operational
 * scenarios directly from the Vehicle Detail view.
 */
export function updateDemoVehicleStatusInDb(
  db: MockDb,
  input: { vehicleId: string; status: VehicleStatus; role: UserRole },
  now: Date = new Date(),
): VehicleDetail {
  if (!ROLE_PERMISSIONS[input.role].manageDemoVehicleStatus) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have permission to change vehicle status.`,
      403,
    );
  }

  const targetVehicle = db.vehicles.find((v) => v.id === input.vehicleId);
  if (!targetVehicle) {
    throw new MockApiError(`Vehicle "${input.vehicleId}" was not found.`, 404);
  }
  if (!isDealershipInScope(input.role, targetVehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have access to this dealership's vehicles.`,
      403,
    );
  }

  if (input.status === "sold") {
    markVehicleSoldInDb(db, input.vehicleId, now);
    return getVehicleDetailInDb(db, input.vehicleId, now);
  }

  const vehicle = db.vehicles.find((v) => v.id === input.vehicleId);
  if (!vehicle) {
    throw new MockApiError(`Vehicle "${input.vehicleId}" was not found.`, 404);
  }
  if (!isDealershipInScope(input.role, vehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(input.role)} does not have access to this dealership's vehicles.`,
      403,
    );
  }
  if (vehicle.status === "sold") {
    throw new MockApiError("Sold vehicles cannot be reopened in this demo.", 409);
  }
  if (vehicle.status !== input.status) {
    const prev = vehicle.status;
    vehicle.status = input.status;
    db.inventoryHistory.push({
      id: `ih-${vehicle.id}-${db.inventoryHistory.length + 1}`,
      vehicleId: vehicle.id,
      occurredAt: now.toISOString(),
      type: "status_changed",
      from: prev,
      to: input.status,
    });
  }

  return getVehicleDetailInDb(db, vehicle.id, now);
}

export function getVehicleDetail(
  vehicleId: string,
  role: UserRole = "dealer_admin",
): Promise<VehicleDetail> {
  return mockResponse(getVehicleDetailInDb(getDb(), vehicleId, new Date(), role));
}

export async function decideRecommendation(
  input: DecideRecommendationInput,
): Promise<VehicleDetail> {
  await delay();
  return structuredClone(decideRecommendationInDb(getDb(), input, new Date()));
}

export async function retryCampaign(input: RetryCampaignInput): Promise<VehicleDetail> {
  await delay();
  return structuredClone(retryCampaignInDb(getDb(), input, new Date()));
}

export async function cancelCampaign(input: CancelCampaignInput): Promise<VehicleDetail> {
  await delay();
  return structuredClone(cancelCampaignInDb(getDb(), input, new Date()));
}

export async function updateDemoVehicleStatus(input: {
  vehicleId: string;
  status: VehicleStatus;
  role: UserRole;
}): Promise<VehicleDetail> {
  await delay();
  return structuredClone(updateDemoVehicleStatusInDb(getDb(), input, new Date()));
}
