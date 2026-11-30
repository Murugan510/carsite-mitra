import { delay, MockApiError, mockResponse } from "@/lib/mock-api";
import {
  getAgeingRule,
  getDaysInStock,
  isValidDailyBudget,
} from "@/lib/rules/ageing";
import {
  getTierRank,
  getTierRule,
  resolveDailyBudget,
  validateTierChoice,
} from "@/lib/rules/campaign-tiers";
import { assessOlderModelRisk } from "@/lib/rules/older-model";
import {
  canActivateCampaign,
  canRetryOrCancelCampaign,
  getRoleLabel,
  isDealershipInScope,
  ROLE_PERMISSIONS,
} from "@/lib/rules/permissions";
import {
  alignRecommendationWithBand,
  evaluateRecommendationDecision,
  explainVehicleFlag,
  getCampaignTypeForDays,
  getRetryBandChange,
  getRetryBlockReason,
  getUpgradeTarget,
  hasPendingFailedActivation,
  retryRequiresBudget,
} from "@/lib/rules/recommendation";
import {
  DECLINE_REASON_MIN_LENGTH,
  evaluateDeclineRequest,
  evaluateReviewRequest,
  evaluateWithdrawRequest,
  findOpenReviewRequest,
  isValidDeclineReason,
  isValidReviewReason,
  REVIEW_REASON_MIN_LENGTH,
  REVIEW_URGENCIES,
} from "@/lib/rules/review-request";
import type { Campaign, CampaignType, UserRole, Vehicle, VehicleStatus } from "@/types/domain";
import type {
  CancelCampaignInput,
  DecideRecommendationInput,
  DeclineReviewRequestInput,
  RequestMarketingReviewInput,
  RetryCampaignInput,
  UpdateCampaignBudgetInput,
  UpgradeCampaignInput,
  VehicleDetail,
  WithdrawReviewRequestInput,
} from "@/types/vehicle-detail";

import { getDaysInStockEnd, getDb, getSoldAtByVehicle, type MockDb } from "../db";
import { closeOpenReviewRequest } from "./review-request-lifecycle";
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

  // Sold vehicles: days stop at the sale date.
  const daysInStock = getDaysInStock(
    vehicle.dateAdded,
    getDaysInStockEnd(vehicle, getSoldAtByVehicle(db), now),
  );
  const rule = getAgeingRule(daysInStock);

  const campaigns = db.campaigns
    .filter((c) => c.vehicleId === vehicle.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const hasActiveCampaign = campaigns.some((c) => c.status === "active");
  const storedRecommendation = db.recommendations.find((r) => r.vehicleId === vehicle.id) ?? null;
  // An undecided recommendation always shows the current band's action, channel and cost.
  const recommendation =
    storedRecommendation && vehicle.status !== "sold"
      ? alignRecommendationWithBand(storedRecommendation, daysInStock)
      : storedRecommendation;

  const inventoryHistory = db.inventoryHistory
    .filter((h) => h.vehicleId === vehicle.id)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const campaignHistory = db.campaignHistory
    .filter((h) => h.vehicleId === vehicle.id)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const reviewRequests = db.reviewRequests
    .filter((r) => r.vehicleId === vehicle.id)
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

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
    reviewRequests,
  };
}

type ActivationPlan = {
  type: CampaignType;
  dailyCostEur: number;
  urgentReason: string | null;
  interventionNote: string | null;
  /** Appended to the `activation_requested` history note. */
  historyNote: string;
};

/**
 * Validates and resolves a new campaign's tier and daily budget (activation and upgrade).
 * Tier: never below the band's recommendation; above it needs an urgent reason.
 * Budget: the brief rate by default, overridable; the escalated tier must have one entered.
 */
function planActivation(input: {
  chosenType: CampaignType;
  recommendedType: CampaignType;
  urgentReason?: string;
  dailyBudgetEur?: number;
  interventionNote?: string;
}): ActivationPlan {
  const tier = validateTierChoice({
    chosen: input.chosenType,
    recommended: input.recommendedType,
    urgentReason: input.urgentReason,
  });
  if (!tier.ok) throw new MockApiError(tier.reason, tier.status);
  const budget = resolveDailyBudget(input.chosenType, input.dailyBudgetEur);
  if (!budget.ok) throw new MockApiError(budget.reason, 400);

  const rule = getTierRule(input.chosenType);
  const urgentReason = tier.aboveRecommendation ? (input.urgentReason?.trim() ?? null) : null;
  const interventionNote =
    input.chosenType === "escalated_intervention" ? input.interventionNote?.trim() || null : null;
  const budgetLabel =
    rule.dailyCostEur === null
      ? "entered budget"
      : budget.isBriefRate
        ? "brief rate"
        : `custom budget; brief rate €${rule.dailyCostEur}/day`;

  return {
    type: input.chosenType,
    dailyCostEur: budget.dailyCostEur,
    urgentReason,
    interventionNote,
    historyNote:
      ` · ${rule.channel} at €${budget.dailyCostEur}/day (${budgetLabel})` +
      (urgentReason
        ? ` · urgent, above the recommended ${getTierRule(input.recommendedType).channel}: ${urgentReason}`
        : "") +
      (interventionNote ? ` · extra intervention: ${interventionNote}` : ""),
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

  // Tier: the band's recommendation by default; a higher tier needs an urgent reason.
  const recommendedType = getCampaignTypeForDays(daysInStock);
  const chosenType = input.campaignType ?? recommendedType;
  let activation: ActivationPlan | null = null;
  if (input.decision === "activate") {
    if (!recommendedType || !chosenType) {
      throw new MockApiError("Vehicles under 60 days in stock are not promoted.", 409);
    }
    activation = planActivation({
      chosenType,
      recommendedType,
      urgentReason: input.urgentReason,
      dailyBudgetEur: input.dailyBudgetEur,
      interventionNote: input.interventionNote,
    });
  }

  if (input.idempotencyKey) {
    db.processedIdempotencyKeys.push(input.idempotencyKey);
  }

  const nowIso = now.toISOString();

  if (input.decision === "activate" && activation) {
    // The recommendation always reflects the band; the campaign may be a higher tier.
    Object.assign(recommendation, alignRecommendationWithBand(recommendation, daysInStock));
    const dailyCostEur = activation.dailyCostEur;
    const campaignId = `cmp-${String(db.campaigns.length + 1).padStart(3, "0")}`;
    const newCampaign: Campaign = {
      id: campaignId,
      vehicleId: vehicle.id,
      type: activation.type,
      dailyCostEur,
      status: input.simulateFailure ? "activation_failed" : "active",
      createdAt: nowIso,
      activatedAt: input.simulateFailure ? null : nowIso,
      endedAt: null,
      urgentReason: activation.urgentReason,
      interventionNote: activation.interventionNote,
    };

    db.campaigns.push(newCampaign);
    db.campaignHistory.push({
      id: `ch-${campaignId}-${db.campaignHistory.length + 1}`,
      campaignId,
      vehicleId: vehicle.id,
      occurredAt: nowIso,
      type: "activation_requested",
      note: `Requested by ${getRoleLabel(input.role)}${activation.historyNote}`,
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
    // Activation is the approval of an open Sales → Marketing review request.
    closeOpenReviewRequest(
      db,
      {
        vehicleId: vehicle.id,
        status: "approved",
        role: input.role,
        note: `Approved: ${campaignId.toUpperCase()} activated by ${getRoleLabel(input.role)}`,
        campaignId,
      },
      now,
    );
  } else {
    recommendation.status = input.decision === "reject" ? "rejected" : "deferred";
    recommendation.decidedAt = nowIso;
    recommendation.decidedByRole = input.role;
    recommendation.decisionNote = input.note?.trim() || null;
    closeOpenReviewRequest(
      db,
      {
        vehicleId: vehicle.id,
        status: "withdrawn",
        role: input.role,
        note: `Recommendation ${recommendation.status} by ${getRoleLabel(input.role)}`,
      },
      now,
    );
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
  const linkedRec = db.recommendations.find(
    (r) => r.vehicleId === vehicle.id && r.campaignId === campaign.id,
  );
  const blockReason = getRetryBlockReason({
    vehicleStatus: vehicle.status,
    hasOtherActiveCampaign: db.campaigns.some(
      (c) => c.vehicleId === vehicle.id && c.status === "active",
    ),
    recommendationStatus: linkedRec?.status,
  });
  if (blockReason) throw new MockApiError(blockReason, 409);

  // A retry starts the campaign today, so it takes today's band (type and cost), like a
  // new activation. The failed attempt never ran, so changing its record is safe.
  const daysInStock = getDaysInStock(vehicle.dateAdded, now);
  const newType = getRetryBandChange(campaign.type, daysInStock);
  const needsBudget = retryRequiresBudget(campaign.type, daysInStock);
  if (needsBudget && !isValidDailyBudget(input.dailyBudgetEur)) {
    throw new MockApiError(
      "The vehicle is now in the 120+ day band. Enter a daily budget (whole euros, at least €1) to retry.",
      400,
    );
  }
  let bandNote = "";
  if (newType) {
    const rule = getAgeingRule(daysInStock);
    campaign.type = newType;
    campaign.dailyCostEur = needsBudget ? (input.dailyBudgetEur ?? null) : rule.dailyCostEur;
    bandNote = ` · moved to the current ${rule.category} day band (${rule.channel}, ${
      needsBudget ? `€${campaign.dailyCostEur}/day entered budget` : `€${rule.dailyCostEur}/day`
    })`;
    if (linkedRec) {
      Object.assign(linkedRec, alignRecommendationWithBand(linkedRec, daysInStock));
    }
  }

  const nowIso = now.toISOString();
  db.campaignHistory.push({
    id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
    campaignId: campaign.id,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "activation_requested",
    note: `Retry requested by ${getRoleLabel(input.role)}${bandNote}`,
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
  closeOpenReviewRequest(
    db,
    {
      vehicleId: vehicle.id,
      status: "approved",
      role: input.role,
      note: `Approved: ${campaign.id.toUpperCase()} activated on retry by ${getRoleLabel(input.role)}`,
      campaignId: campaign.id,
    },
    now,
  );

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
    // Back to awaiting a decision: clear the old decision so it isn't shown as current.
    rec.status = "pending";
    rec.decidedAt = null;
    rec.decidedByRole = null;
    rec.decisionNote = null;
  }

  return getVehicleDetailInDb(db, campaign.vehicleId, now);
}

/**
 * Shared guard for campaign changes: permission, existence, dealership scope and (unless
 * `requireActive` is false, e.g. for an idempotent replay) an active campaign.
 */
function getActiveManageableCampaign(
  db: MockDb,
  campaignId: string,
  role: UserRole,
  action: string,
  { requireActive = true }: { requireActive?: boolean } = {},
): { campaign: Campaign; vehicle: Vehicle } {
  if (!canRetryOrCancelCampaign(role) || !canActivateCampaign(role)) {
    throw new MockApiError(`${getRoleLabel(role)} does not have permission to ${action}.`, 403);
  }
  const campaign = db.campaigns.find((c) => c.id === campaignId);
  if (!campaign) {
    throw new MockApiError(`Campaign "${campaignId}" was not found.`, 404);
  }
  const vehicle = db.vehicles.find((v) => v.id === campaign.vehicleId);
  if (!vehicle) {
    throw new MockApiError(`Vehicle "${campaign.vehicleId}" was not found.`, 404);
  }
  if (!isDealershipInScope(role, vehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(role)} does not have access to this dealership's campaigns.`,
      403,
    );
  }
  if (requireActive && campaign.status !== "active") {
    throw new MockApiError(`Only active campaigns allow you to ${action}.`, 409);
  }
  return { campaign, vehicle };
}

/**
 * Change the daily budget of any active campaign (demo assumption, decided with the user:
 * the brief's €50 / €100 rates are illustrative defaults, not fixed prices). The change is
 * appended to history with old and new values; spend uses the budget in effect each day.
 */
export function updateCampaignBudgetInDb(
  db: MockDb,
  input: UpdateCampaignBudgetInput,
  now: Date = new Date(),
): VehicleDetail {
  const { campaign } = getActiveManageableCampaign(
    db,
    input.campaignId,
    input.role,
    "change the budget",
  );
  if (!isValidDailyBudget(input.dailyBudgetEur)) {
    throw new MockApiError("Enter a daily budget in whole euros, at least €1.", 400);
  }
  if (input.dailyBudgetEur === campaign.dailyCostEur) {
    throw new MockApiError(`The daily budget is already €${input.dailyBudgetEur}/day.`, 409);
  }

  const fromEur = campaign.dailyCostEur;
  campaign.dailyCostEur = input.dailyBudgetEur;
  db.campaignHistory.push({
    id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
    campaignId: campaign.id,
    vehicleId: campaign.vehicleId,
    occurredAt: now.toISOString(),
    type: "budget_changed",
    fromEur,
    toEur: input.dailyBudgetEur,
    note: `€${fromEur ?? "?"}/day → €${input.dailyBudgetEur}/day by ${getRoleLabel(input.role)}`,
  });

  return getVehicleDetailInDb(db, campaign.vehicleId, now);
}

/**
 * Replace an active campaign with one for the vehicle's current, higher band
 * (e.g. Social media → TikTok at 90 days). The old campaign ends as `upgraded`
 * and links to its replacement; the recommendation moves to the new band.
 */
export function upgradeCampaignInDb(
  db: MockDb,
  input: UpgradeCampaignInput,
  now: Date = new Date(),
): VehicleDetail {
  // Idempotent replay first: the original upgrade already ended this campaign, so the
  // "active" check would wrongly turn a retried request into a 409.
  if (input.idempotencyKey && db.processedIdempotencyKeys.includes(input.idempotencyKey)) {
    const { vehicle } = getActiveManageableCampaign(
      db,
      input.campaignId,
      input.role,
      "upgrade the campaign",
      { requireActive: false },
    );
    return getVehicleDetailInDb(db, vehicle.id, now);
  }
  const { campaign, vehicle } = getActiveManageableCampaign(
    db,
    input.campaignId,
    input.role,
    "upgrade the campaign",
  );
  if (vehicle.status !== "available") {
    throw new MockApiError("Cannot upgrade while the vehicle is reserved for a buyer.", 409);
  }

  const daysInStock = getDaysInStock(vehicle.dateAdded, now);
  const rule = getAgeingRule(daysInStock);
  const bandType = getCampaignTypeForDays(daysInStock);
  // Default target: the vehicle's current band. Any higher tier may be chosen (urgent case).
  const target = input.targetType ?? getUpgradeTarget(campaign.type, daysInStock);
  if (!target || !bandType) {
    throw new MockApiError(
      "This campaign already matches the vehicle's ageing band. Choose a higher tier to upgrade.",
      409,
    );
  }
  if (getTierRank(target) <= getTierRank(campaign.type)) {
    throw new MockApiError("An upgrade must move to a higher tier than the current campaign.", 409);
  }
  const plan = planActivation({
    chosenType: target,
    recommendedType: bandType,
    urgentReason: input.urgentReason,
    dailyBudgetEur: input.dailyBudgetEur,
    interventionNote: input.interventionNote,
  });
  if (input.idempotencyKey) db.processedIdempotencyKeys.push(input.idempotencyKey);

  const nowIso = now.toISOString();
  const newId = `cmp-${String(db.campaigns.length + 1).padStart(3, "0")}`;
  const dailyCostEur = plan.dailyCostEur;
  const fromChannel = getTierRule(campaign.type).channel;
  const toChannel = getTierRule(target).channel;

  campaign.status = "upgraded";
  campaign.endedAt = nowIso;
  db.campaignHistory.push({
    id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
    campaignId: campaign.id,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "upgraded",
    replacedByCampaignId: newId,
    note: `${fromChannel} → ${toChannel} at ${daysInStock} days by ${getRoleLabel(input.role)} (replaced by ${newId.toUpperCase()})`,
  });

  db.campaigns.push({
    id: newId,
    vehicleId: vehicle.id,
    type: target,
    dailyCostEur,
    status: "active",
    createdAt: nowIso,
    activatedAt: nowIso,
    endedAt: null,
    urgentReason: plan.urgentReason,
    interventionNote: plan.interventionNote,
  });
  db.campaignHistory.push({
    id: `ch-${newId}-${db.campaignHistory.length + 1}`,
    campaignId: newId,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "activation_requested",
    note: `Upgrade from ${campaign.id.toUpperCase()} requested by ${getRoleLabel(input.role)}${plan.historyNote}`,
  });
  db.campaignHistory.push({
    id: `ch-${newId}-${db.campaignHistory.length + 1}`,
    campaignId: newId,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "activated",
  });

  const rec = db.recommendations.find(
    (r) => r.vehicleId === vehicle.id && r.campaignId === campaign.id,
  );
  if (rec) {
    // The recommendation follows the band; the campaign may be a higher (urgent) tier.
    Object.assign(rec, {
      ageingCategory: rule.category,
      action: bandType,
      channel: rule.channel,
      dailyCostEur: rule.dailyCostEur,
      reason: `In stock for ${daysInStock} days, crossing the ${rule.minDays}-day threshold for ${rule.actionLabel}.`,
      campaignId: newId,
    });
  }

  return getVehicleDetailInDb(db, vehicle.id, now);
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

/**
 * Sales → Marketing handoff: ask Marketing to review this vehicle's recommendation.
 * Eligibility is the shared `evaluateReviewRequest` rule; one open request per vehicle.
 */
export function requestMarketingReviewInDb(
  db: MockDb,
  input: RequestMarketingReviewInput,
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
  const recommendation = db.recommendations.find((r) => r.vehicleId === vehicle.id) ?? null;
  const vehicleCampaigns = db.campaigns.filter((c) => c.vehicleId === vehicle.id);
  const check = evaluateReviewRequest({
    role: input.role,
    vehicleStatus: vehicle.status,
    daysInStock: getDaysInStock(vehicle.dateAdded, now),
    hasActiveCampaign: vehicleCampaigns.some((c) => c.status === "active"),
    hasFailedActivation: hasPendingFailedActivation(recommendation, vehicleCampaigns),
    recommendationStatus: recommendation?.status ?? null,
    hasOpenRequest: findOpenReviewRequest(db.reviewRequests, vehicle.id) !== null,
  });
  if (!check.allowed) throw new MockApiError(check.reason, check.status);
  if (!isValidReviewReason(input.reason)) {
    throw new MockApiError(
      `Give a reason for the review (at least ${REVIEW_REASON_MIN_LENGTH} characters).`,
      400,
    );
  }
  if (!REVIEW_URGENCIES.includes(input.urgency)) {
    throw new MockApiError("Urgency must be normal or high.", 400);
  }

  const nowIso = now.toISOString();
  const id = `mrr-${String(db.reviewRequests.length + 1).padStart(3, "0")}`;
  const reason = input.reason.trim();
  db.reviewRequests.push({
    id,
    vehicleId: vehicle.id,
    recommendationId: recommendation!.id,
    status: "open",
    urgency: input.urgency,
    reason,
    salesContext: input.salesContext?.trim() || null,
    requestedByRole: input.role,
    requestedAt: nowIso,
    closedAt: null,
    closedByRole: null,
    closeNote: null,
    campaignId: null,
  });
  db.reviewRequestHistory.push({
    id: `rh-${id}-${db.reviewRequestHistory.length + 1}`,
    requestId: id,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "requested",
    role: input.role,
    note: reason,
  });
  return getVehicleDetailInDb(db, vehicle.id, now);
}

function getScopedRequest(db: MockDb, requestId: string, role: UserRole) {
  const request = db.reviewRequests.find((r) => r.id === requestId);
  if (!request) {
    throw new MockApiError(`Review request "${requestId}" was not found.`, 404);
  }
  const vehicle = db.vehicles.find((v) => v.id === request.vehicleId);
  if (!vehicle || !isDealershipInScope(role, vehicle.dealershipId)) {
    throw new MockApiError(
      `${getRoleLabel(role)} does not have access to this dealership's vehicles.`,
      403,
    );
  }
  return request;
}

/** Marketing declines a review request with a reason. The recommendation stays pending. */
export function declineReviewRequestInDb(
  db: MockDb,
  input: DeclineReviewRequestInput,
  now: Date = new Date(),
): VehicleDetail {
  const request = getScopedRequest(db, input.requestId, input.role);
  const check = evaluateDeclineRequest({ role: input.role, requestStatus: request.status });
  if (!check.allowed) throw new MockApiError(check.reason, check.status);
  if (!isValidDeclineReason(input.reason)) {
    throw new MockApiError(
      `Give a reason for declining (at least ${DECLINE_REASON_MIN_LENGTH} characters).`,
      400,
    );
  }
  closeOpenReviewRequest(
    db,
    { vehicleId: request.vehicleId, status: "declined", role: input.role, note: input.reason.trim() },
    now,
  );
  return getVehicleDetailInDb(db, request.vehicleId, now);
}

/** The requesting side withdraws an open request (no longer needed). */
export function withdrawReviewRequestInDb(
  db: MockDb,
  input: WithdrawReviewRequestInput,
  now: Date = new Date(),
): VehicleDetail {
  const request = getScopedRequest(db, input.requestId, input.role);
  const check = evaluateWithdrawRequest({ role: input.role, requestStatus: request.status });
  if (!check.allowed) throw new MockApiError(check.reason, check.status);
  closeOpenReviewRequest(
    db,
    {
      vehicleId: request.vehicleId,
      status: "withdrawn",
      role: input.role,
      note: `Withdrawn by ${getRoleLabel(input.role)}`,
    },
    now,
  );
  return getVehicleDetailInDb(db, request.vehicleId, now);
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

export async function updateCampaignBudget(
  input: UpdateCampaignBudgetInput,
): Promise<VehicleDetail> {
  await delay();
  return structuredClone(updateCampaignBudgetInDb(getDb(), input, new Date()));
}

export async function upgradeCampaign(input: UpgradeCampaignInput): Promise<VehicleDetail> {
  await delay();
  return structuredClone(upgradeCampaignInDb(getDb(), input, new Date()));
}

export async function updateDemoVehicleStatus(input: {
  vehicleId: string;
  status: VehicleStatus;
  role: UserRole;
}): Promise<VehicleDetail> {
  await delay();
  return structuredClone(updateDemoVehicleStatusInDb(getDb(), input, new Date()));
}

export async function requestMarketingReview(
  input: RequestMarketingReviewInput,
): Promise<VehicleDetail> {
  await delay();
  return structuredClone(requestMarketingReviewInDb(getDb(), input, new Date()));
}

export async function declineReviewRequest(
  input: DeclineReviewRequestInput,
): Promise<VehicleDetail> {
  await delay();
  return structuredClone(declineReviewRequestInDb(getDb(), input, new Date()));
}

export async function withdrawReviewRequest(
  input: WithdrawReviewRequestInput,
): Promise<VehicleDetail> {
  await delay();
  return structuredClone(withdrawReviewRequestInDb(getDb(), input, new Date()));
}
