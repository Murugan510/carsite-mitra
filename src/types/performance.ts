import type {
  CampaignHistoryRecord,
  CampaignStatus,
  CampaignType,
  IsoDateTime,
} from "./domain";

export type PerformanceSummary = {
  totalCampaigns: number;
  activeCampaigns: number;
  activeDailySpendEur: number;
  completedCampaigns: number;
  soldAfterActivation: number;
  /** `null` when denominator (activated campaigns: active + completed) is 0. */
  observedSaleRatePct: number | null;
  /** Number of activated campaigns used as denominator for `observedSaleRatePct`. */
  saleRateDenominator: number;
  /** `null` when no vehicles have been sold after campaign activation. */
  averageDaysToSale: number | null;
};

export type DealershipPerformanceRow = {
  dealershipId: string;
  dealershipName: string;
  activeCampaigns: number;
  activeDailySpendEur: number;
  completedCampaigns: number;
  soldAfterActivation: number;
  observedSaleRatePct: number | null;
  averageDaysToSale: number | null;
};

export type ChannelPerformanceRow = {
  channel: string;
  actionLabel: string;
  statedDailyCostEur: number | null;
  totalCampaigns: number;
  activeCampaigns: number;
  failedActivations: number;
  completedCampaigns: number;
  soldAfterActivation: number;
  observedSaleRatePct: number | null;
  averageDaysToSale: number | null;
};

export type CampaignPerformanceItem = {
  campaignId: string;
  vehicleId: string;
  stockReference: string;
  make: string;
  model: string;
  dealershipId: string;
  dealershipName: string;
  type: CampaignType;
  actionLabel: string;
  channel: string;
  status: CampaignStatus;
  dailyCostEur: number | null;
  activatedAt: IsoDateTime | null;
  endedAt: IsoDateTime | null;
  daysActive: number | null;
  soldAfterActivation: boolean;
  daysToSale: number | null;
};

export type PerformanceOverview = {
  generatedAt: IsoDateTime;
  summary: PerformanceSummary;
  byDealership: DealershipPerformanceRow[];
  byChannel: ChannelPerformanceRow[];
  campaigns: CampaignPerformanceItem[];
};

export type CampaignPerformanceDetail = {
  item: CampaignPerformanceItem;
  history: CampaignHistoryRecord[];
};
