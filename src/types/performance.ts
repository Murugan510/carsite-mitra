import type {
  CampaignHistoryRecord,
  CampaignStatus,
  CampaignType,
  IsoDateTime,
} from "./domain";

export type CampaignFunnelMetrics = {
  impressions: number;
  clicks: number;
  enquiries: number;
  pendingEnquiries: number;
  convertedEnquiries: number;
  lostEnquiries: number;
  resolvedEnquiries: number;
  attributedSales: number;
  campaignSpendEur: number;
  clickThroughRatePct: number | null;
  clickToEnquiryRatePct: number | null;
  resolvedEnquiryConversionPct: number | null;
  costPerEnquiryEur: number | null;
  costPerAttributedSaleEur: number | null;
  reportingPeriod: string | null;
};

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
  /** Activated campaigns with no channel reach data (started in this demo session). */
  campaignsWithoutChannelData: number;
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
  funnel: CampaignFunnelMetrics;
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
  funnel: CampaignFunnelMetrics;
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
  funnel: CampaignFunnelMetrics;
  /**
   * Whether channel reach data (impressions, clicks) exists. Only seeded campaigns have
   * sample reach data; campaigns started in the demo session have none, and none is invented.
   */
  hasChannelData: boolean;
};

export type PerformanceOverview = {
  generatedAt: IsoDateTime;
  summary: PerformanceSummary;
  funnel: CampaignFunnelMetrics;
  byDealership: DealershipPerformanceRow[];
  byChannel: ChannelPerformanceRow[];
  campaigns: CampaignPerformanceItem[];
};

export type CampaignPerformanceDetail = {
  item: CampaignPerformanceItem;
  history: CampaignHistoryRecord[];
};
