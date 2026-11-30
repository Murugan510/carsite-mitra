/**
 * Shared domain types. Entities hold current state; history records are
 * append-only (see CLAUDE.md, "current-state entities + history records").
 */

/** ISO calendar date, `YYYY-MM-DD`. */
export type IsoDate = string;
/** ISO timestamp, e.g. `2026-11-29T10:15:00.000Z`. */
export type IsoDateTime = string;

export type Dealership = {
  id: string;
  name: string;
  city: string;
};

export type UserRole = "dealer_admin" | "sales_manager" | "marketing_manager";

export type VehicleStatus = "available" | "reserved" | "sold";

export type VehicleCategory = "Hatchback" | "Sedan" | "SUV" | "MPV" | "Estate";

export type Vehicle = {
  id: string;
  stockReference: string;
  registration: string;
  make: string;
  model: string;
  year: number;
  manufacturingYear?: number | null;
  category: VehicleCategory;
  mileageKm: number;
  priceEur: number;
  dealershipId: string;
  status: VehicleStatus;
  dateAdded: IsoDate;
};

export type OlderModelRiskStatus = "older_model" | "not_older" | "unknown";

/** Keys of the illustrative ageing bands from the brief. */
export type AgeingCategory = "0-59" | "60-89" | "90-119" | "120+";

export type RecommendedAction =
  | "standard_monitoring"
  | "social_media_promotion"
  | "enhanced_tiktok_promotion"
  | "escalated_intervention";

/** A campaign is any recommended action other than standard monitoring. */
export type CampaignType = Exclude<RecommendedAction, "standard_monitoring">;

/** Proposed lifecycle; refined in the campaign workflow module. */
/**
 * `upgraded`: ended because the vehicle moved into a higher ageing band and a campaign for
 * that band replaced it. `stopped`: ended because the vehicle was sold.
 */
export type CampaignStatus = "active" | "activation_failed" | "cancelled" | "stopped" | "upgraded";

export type Campaign = {
  id: string;
  vehicleId: string;
  type: CampaignType;
  /**
   * Daily budget (whole €). Defaults to the brief's stated rate for the tier and may be
   * overridden; the 120+ escalated tier has no stated rate, so it is always entered.
   */
  dailyCostEur: number | null;
  status: CampaignStatus;
  createdAt: IsoDateTime;
  activatedAt: IsoDateTime | null;
  endedAt: IsoDateTime | null;
  /** Set when the tier was chosen above the age-band recommendation (urgent case). */
  urgentReason?: string | null;
  /** Escalated tier only: optional extra intervention alongside Social + TikTok. */
  interventionNote?: string | null;
};

export type InventoryHistoryRecord = {
  id: string;
  vehicleId: string;
  occurredAt: IsoDateTime;
} & (
  | { type: "added_to_stock"; dealershipId: string; priceEur: number }
  | { type: "price_changed"; fromEur: number; toEur: number }
  | { type: "status_changed"; from: VehicleStatus; to: VehicleStatus }
);

export type RecommendationStatus = "pending" | "activated" | "rejected" | "deferred";

export type RecommendationDecision = "activate" | "reject" | "defer";

export type Recommendation = {
  id: string;
  vehicleId: string;
  ageingCategory: AgeingCategory;
  action: CampaignType;
  channel: string;
  /** From the central rule config. `null` = not specified in the brief (e.g. 120+ days). */
  dailyCostEur: number | null;
  reason: string;
  status: RecommendationStatus;
  createdAt: IsoDateTime;
  decidedAt: IsoDateTime | null;
  decidedByRole: UserRole | null;
  decisionNote: string | null;
  campaignId: string | null;
};

export type CampaignHistoryRecord = {
  id: string;
  campaignId: string;
  vehicleId: string;
  occurredAt: IsoDateTime;
  type:
    | "activation_requested"
    | "activated"
    | "activation_failed"
    | "cancelled"
    | "stopped"
    | "budget_changed"
    | "upgraded";
  note?: string;
  /** `budget_changed` only: daily budget before and after (whole €). */
  fromEur?: number | null;
  toEur?: number;
  /** `upgraded` only: the campaign that replaced this one. */
  replacedByCampaignId?: string;
};

export type EnquiryStatus = "pending" | "converted" | "lost";

export type CampaignEnquiry = {
  id: string;
  campaignId: string;
  vehicleId: string;
  dealershipId: string;
  createdAt: IsoDateTime;
  status: EnquiryStatus;
  /** Set only when `status === "converted"` and linked to a valid sold vehicle. */
  attributedVehicleId?: string;
};

export type CampaignFunnelRecord = {
  campaignId: string;
  impressions: number;
  clicks: number;
  reportingPeriod: string;
};

/**
 * Sales → Marketing handoff (demo assumption, decided with the user): a Sales Manager asks
 * Marketing to review a vehicle's recommendation. It's an extra path, not a gate: Marketing
 * can still activate without one, and any activation approves the open request.
 * - `approved`: a campaign was activated for the vehicle (linked via `campaignId`).
 * - `declined`: Marketing declined with a reason; the recommendation stays pending.
 * - `withdrawn`: closed by the requester, or because the recommendation was rejected or
 *   deferred, or the vehicle was sold.
 */
export type ReviewRequestStatus = "open" | "approved" | "declined" | "withdrawn";

export type ReviewRequestUrgency = "normal" | "high";

export type MarketingReviewRequest = {
  id: string;
  vehicleId: string;
  recommendationId: string;
  status: ReviewRequestStatus;
  urgency: ReviewRequestUrgency;
  reason: string;
  salesContext: string | null;
  requestedByRole: UserRole;
  requestedAt: IsoDateTime;
  /** Set when the request is approved, declined or withdrawn. */
  closedAt: IsoDateTime | null;
  closedByRole: UserRole | null;
  /** Decline reason, or why it was withdrawn. */
  closeNote: string | null;
  campaignId: string | null;
};

export type ReviewRequestHistoryRecord = {
  id: string;
  requestId: string;
  vehicleId: string;
  occurredAt: IsoDateTime;
  type: "requested" | "approved" | "declined" | "withdrawn";
  role: UserRole | null;
  note?: string;
};

