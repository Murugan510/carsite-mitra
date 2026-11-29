import type {
  AgeingCategory,
  IsoDateTime,
  VehicleStatus,
} from "./domain";

/** Proposed contract for `GET /api/dashboard/overview` (not a confirmed backend API). */
export type DashboardOverview = {
  generatedAt: IsoDateTime;
  totals: {
    inStock: number;
    available: number;
    reserved: number;
    averageDaysInStock: number;
    requiringAttention: number;
    activeCampaigns: number;
    /** Sum of stated daily costs of active campaigns. */
    activeCampaignDailySpendEur: number;
    failedActivations: number;
    olderModelCount: number;
    reservedBlockedCount: number;
  };
  ageing: AgeingBucket[];
  dealerships: DealershipSummary[];
  /** Oldest vehicles requiring attention, oldest first. */
  attentionQueue: AttentionItem[];
  /** Most recently activated campaigns first. */
  activeCampaigns: ActiveCampaignItem[];
};

export type AgeingBucket = {
  category: AgeingCategory;
  label: string;
  actionLabel: string;
  dailyCostEur: number | null;
  count: number;
};

export type DealershipSummary = {
  id: string;
  name: string;
  inStock: number;
  averageDaysInStock: number;
  requiringAttention: number;
  activeCampaigns: number;
  ageing: Record<AgeingCategory, number>;
};

export type AttentionItem = {
  vehicleId: string;
  stockReference: string;
  make: string;
  model: string;
  dealershipName: string;
  status: VehicleStatus;
  daysInStock: number;
  ageingCategory: AgeingCategory;
  recommendedActionLabel: string;
  dailyCostEur: number | null;
};

export type ActiveCampaignItem = {
  campaignId: string;
  vehicleId: string;
  stockReference: string;
  make: string;
  model: string;
  dealershipName: string;
  campaignLabel: string;
  dailyCostEur: number | null;
  activatedAt: IsoDateTime;
  daysInStock: number;
};
