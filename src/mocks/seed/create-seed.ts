import { getAgeingRule, getDaysInStock, toIsoDate } from "@/lib/rules/ageing";
import type {
  Campaign,
  CampaignEnquiry,
  CampaignFunnelRecord,
  CampaignHistoryRecord,
  CampaignType,
  Dealership,
  InventoryHistoryRecord,
  IsoDateTime,
  MarketingReviewRequest,
  Recommendation,
  ReviewRequestHistoryRecord,
  Vehicle,
} from "@/types/domain";

import { CATALOGUE, DEALERSHIPS } from "./catalogue";

export type SeedData = {
  dealerships: Dealership[];
  vehicles: Vehicle[];
  recommendations: Recommendation[];
  campaigns: Campaign[];
  inventoryHistory: InventoryHistoryRecord[];
  campaignHistory: CampaignHistoryRecord[];
  campaignFunnels: CampaignFunnelRecord[];
  enquiries: CampaignEnquiry[];
  reviewRequests: MarketingReviewRequest[];
  reviewRequestHistory: ReviewRequestHistoryRecord[];
  processedIdempotencyKeys: string[];
};

const VEHICLE_COUNT = 150;
const RNG_SEED = 20261129;

/**
 * Uneven but deterministic dealership distribution (sample data, sum = 150).
 * Keeps boundary-age vehicles spread across all three locations.
 */
const DEALERSHIP_TARGET_COUNTS: Record<string, number> = {
  hsr: 58,
  wfd: 52,
  inr: 40,
};

/**
 * Days-in-stock spread for demo purposes (sample data, not a business rule).
 * Ensures every ageing band is populated.
 */
const DAY_BANDS: readonly { weight: number; min: number; max: number }[] = [
  { weight: 0.58, min: 0, max: 59 },
  { weight: 0.22, min: 60, max: 89 },
  { weight: 0.17, min: 90, max: 119 },
  // Kept small: the 120+ intervention's cost and form are unspecified, so only a few examples.
  { weight: 0.03, min: 120, max: 200 },
];

/** Boundary ages placed on the first vehicles so the thresholds are visible in the demo. */
const BOUNDARY_DAYS = [59, 60, 89, 90, 119, 120];

/** Deterministic PRNG (mulberry32) so the seed is identical on every load. */
function createRng(seed: number) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
  return { next, int, pick };
}

function daysAgo(now: Date, days: number, hour = 10): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hour);
  return d;
}

function iso(date: Date): IsoDateTime {
  return date.toISOString();
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, "0");
}

export function createSeed(now: Date): SeedData {
  const rng = createRng(RNG_SEED);
  const vehicles: Vehicle[] = [];
  const recommendations: Recommendation[] = [];
  const campaigns: Campaign[] = [];
  const inventoryHistory: InventoryHistoryRecord[] = [];
  const campaignHistory: CampaignHistoryRecord[] = [];
  const stockCounters = new Map<string, number>();
  const dealershipSchedule: Dealership[] = [];
  const remaining = new Map(
    DEALERSHIPS.map((d) => [d.id, DEALERSHIP_TARGET_COUNTS[d.id] ?? 0]),
  );
  while (dealershipSchedule.length < VEHICLE_COUNT) {
    let addedInRound = false;
    for (const d of DEALERSHIPS) {
      const left = remaining.get(d.id) ?? 0;
      if (left > 0) {
        dealershipSchedule.push(d);
        remaining.set(d.id, left - 1);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
  }
  let failedCampaigns = 0;

  const pickDays = (index: number): number => {
    if (index < BOUNDARY_DAYS.length) return BOUNDARY_DAYS[index];
    let r = rng.next();
    for (const band of DAY_BANDS) {
      if (r < band.weight) return rng.int(band.min, band.max);
      r -= band.weight;
    }
    return rng.int(0, 59);
  };

  for (let i = 0; i < VEHICLE_COUNT; i++) {
    const dealership = dealershipSchedule[i];
    const entry = rng.pick(CATALOGUE);
    const days = pickDays(i);
    const added = daysAgo(now, days, 9);
    const listPrice = Math.round(rng.int(entry.priceEur[0], entry.priceEur[1]) / 50) * 50;
    const stockNo = (stockCounters.get(dealership.id) ?? 0) + 1;
    stockCounters.set(dealership.id, stockNo);

    const id = `veh-${pad(i + 1, 3)}`;
    const mfgYear = Math.min(rng.int(2016, 2024), now.getFullYear());
    const vehicle: Vehicle = {
      id,
      stockReference: `${dealership.id.toUpperCase()}-${pad(stockNo, 3)}`,
      registration: `KA ${pad(rng.int(1, 53), 2)} ${String.fromCharCode(65 + rng.int(0, 25), 65 + rng.int(0, 25))} ${pad(rng.int(1, 9999), 4)}`,
      make: entry.make,
      model: entry.model,
      year: mfgYear,
      manufacturingYear: mfgYear,
      category: entry.category,
      mileageKm: rng.int(8, 120) * 1000,
      priceEur: listPrice,
      dealershipId: dealership.id,
      status: rng.next() < 0.07 ? "reserved" : "available",
      dateAdded: toIsoDate(added),
    };

    inventoryHistory.push({
      id: `ih-${id}-1`,
      vehicleId: id,
      occurredAt: iso(added),
      type: "added_to_stock",
      dealershipId: dealership.id,
      priceEur: listPrice,
    });

    // Some older vehicles have had a price reduction (sample history).
    if (days > 45 && rng.next() < 0.4) {
      const reduced = Math.round((listPrice * (1 - rng.int(3, 8) / 100)) / 50) * 50;
      vehicle.priceEur = reduced;
      inventoryHistory.push({
        id: `ih-${id}-2`,
        vehicleId: id,
        occurredAt: iso(daysAgo(now, rng.int(1, days - 30), 14)),
        type: "price_changed",
        fromEur: listPrice,
        toEur: reduced,
      });
    }

    if (vehicle.status === "reserved") {
      inventoryHistory.push({
        id: `ih-${id}-3`,
        vehicleId: id,
        occurredAt: iso(daysAgo(now, Math.min(days, rng.int(0, 6)), 16)),
        type: "status_changed",
        from: "available",
        to: "reserved",
      });
    }

    vehicles.push(vehicle);

    // Recommendation & sample campaigns for vehicles at 60+ days.
    const rule = getAgeingRule(days);
    if (rule.action === "standard_monitoring") continue;

    const recId = `rec-${pad(recommendations.length + 1, 3)}`;
    const recCreatedAt = iso(daysAgo(now, days - rule.minDays, 10));
    const recommendation: Recommendation = {
      id: recId,
      vehicleId: id,
      ageingCategory: rule.category,
      action: rule.action as CampaignType,
      channel: rule.channel,
      dailyCostEur: rule.dailyCostEur,
      reason: `In stock for ${days} days, crossing the ${rule.minDays}-day threshold for ${rule.actionLabel}.`,
      status: "pending",
      createdAt: recCreatedAt,
      decidedAt: null,
      decidedByRole: null,
      decisionNote: null,
      campaignId: null,
    };

    if (rule.dailyCostEur !== null) {
      const roll = rng.next();
      const isFailed = roll < 0.06 && failedCampaigns < 3;
      if (isFailed || roll < 0.45) {
        const campaignId = `cmp-${pad(campaigns.length + 1, 3)}`;
        const requested = daysAgo(now, rng.int(0, days - rule.minDays), 11);
        const type = rule.action as CampaignType;
        campaigns.push({
          id: campaignId,
          vehicleId: id,
          type,
          dailyCostEur: rule.dailyCostEur,
          status: isFailed ? "activation_failed" : "active",
          createdAt: iso(requested),
          activatedAt: isFailed ? null : iso(requested),
          endedAt: null,
        });
        campaignHistory.push({
          id: `ch-${campaignId}-1`,
          campaignId,
          vehicleId: id,
          occurredAt: iso(requested),
          type: "activation_requested",
        });
        campaignHistory.push({
          id: `ch-${campaignId}-2`,
          campaignId,
          vehicleId: id,
          occurredAt: iso(requested),
          type: isFailed ? "activation_failed" : "activated",
          note: isFailed ? "Simulated channel error (demo data)" : undefined,
        });
        if (isFailed) {
          failedCampaigns++;
          recommendation.campaignId = campaignId;
        } else {
          recommendation.status = "activated";
          recommendation.decidedAt = iso(requested);
          recommendation.decidedByRole = "marketing_manager";
          recommendation.campaignId = campaignId;
        }
      }
    }

    recommendations.push(recommendation);
  }

  // Deterministic cancelled campaign examples (1 in 60–89, 1 in 90–119) on available vehicles.
  const cancelledTargets: Array<"social_media_promotion" | "enhanced_tiktok_promotion"> = [
    "social_media_promotion",
    "enhanced_tiktok_promotion",
  ];
  for (const targetType of cancelledTargets) {
    const candidate = campaigns.find((c) => {
      if (c.status !== "active" || c.type !== targetType) return false;
      const v = vehicles.find((veh) => veh.id === c.vehicleId);
      return v?.status === "available";
    });
    if (!candidate) continue;

    const activatedMs = new Date(candidate.activatedAt ?? candidate.createdAt).getTime();
    const endedAt = iso(new Date(Math.min(now.getTime(), activatedMs + 2 * 24 * 60 * 60 * 1000)));
    candidate.status = "cancelled";
    candidate.endedAt = endedAt;

    campaignHistory.push({
      id: `ch-${candidate.id}-3`,
      campaignId: candidate.id,
      vehicleId: candidate.vehicleId,
      occurredAt: endedAt,
      type: "cancelled",
      note: "Cancelled by Marketing Manager (demo history)",
    });

    const linkedRec = recommendations.find(
      (r) => r.vehicleId === candidate.vehicleId && r.campaignId === candidate.id,
    );
    if (linkedRec && linkedRec.status === "activated") {
      Object.assign(linkedRec, {
        status: "pending",
        decidedAt: null,
        decidedByRole: null,
        decisionNote: null,
      });
    }
  }

  // Deterministic upgrade-ready examples (demo data): an active campaign that started in a
  // lower band than the vehicle is in today, so "Upgrade" can be shown.
  // 1) A 90–119 day vehicle whose Social media campaign started at 75 days.
  // 2) A 120+ day vehicle (not the veh-006 boundary example) with a TikTok campaign from 110 days.
  const daysOf = (vehicleId: string): number =>
    getDaysInStock(vehicles.find((v) => v.id === vehicleId)!.dateAdded, now);
  const toSocial = campaigns.find((c) => {
    if (c.status !== "active" || c.type !== "enhanced_tiktok_promotion") return false;
    const v = vehicles.find((veh) => veh.id === c.vehicleId);
    return v?.status === "available" && daysOf(c.vehicleId) >= 95 && daysOf(c.vehicleId) < 120;
  });
  if (toSocial) {
    const startedAt = iso(daysAgo(now, daysOf(toSocial.vehicleId) - 75, 11));
    const socialRule = getAgeingRule(75);
    toSocial.type = "social_media_promotion";
    toSocial.dailyCostEur = socialRule.dailyCostEur;
    toSocial.createdAt = startedAt;
    toSocial.activatedAt = startedAt;
    for (const h of campaignHistory) {
      if (h.campaignId === toSocial.id) h.occurredAt = startedAt;
    }
    const rec = recommendations.find((r) => r.campaignId === toSocial.id);
    if (rec) {
      Object.assign(rec, {
        ageingCategory: socialRule.category,
        action: "social_media_promotion",
        channel: socialRule.channel,
        dailyCostEur: socialRule.dailyCostEur,
        decidedAt: startedAt,
      });
    }
  }

  const escalationCandidate = vehicles.find(
    (v) =>
      v.id !== "veh-006" &&
      v.status === "available" &&
      daysOf(v.id) >= 125 &&
      !campaigns.some((c) => c.vehicleId === v.id),
  );
  const escalationRec = escalationCandidate
    ? recommendations.find((r) => r.vehicleId === escalationCandidate.id)
    : undefined;
  if (escalationCandidate && escalationRec) {
    const tiktokRule = getAgeingRule(110);
    const startedAt = iso(daysAgo(now, daysOf(escalationCandidate.id) - 110, 11));
    const campaignId = `cmp-${pad(campaigns.length + 1, 3)}`;
    campaigns.push({
      id: campaignId,
      vehicleId: escalationCandidate.id,
      type: "enhanced_tiktok_promotion",
      dailyCostEur: tiktokRule.dailyCostEur,
      status: "active",
      createdAt: startedAt,
      activatedAt: startedAt,
      endedAt: null,
    });
    campaignHistory.push(
      {
        id: `ch-${campaignId}-1`,
        campaignId,
        vehicleId: escalationCandidate.id,
        occurredAt: startedAt,
        type: "activation_requested",
      },
      {
        id: `ch-${campaignId}-2`,
        campaignId,
        vehicleId: escalationCandidate.id,
        occurredAt: startedAt,
        type: "activated",
      },
    );
    Object.assign(escalationRec, {
      ageingCategory: tiktokRule.category,
      action: "enhanced_tiktok_promotion",
      channel: tiktokRule.channel,
      dailyCostEur: tiktokRule.dailyCostEur,
      status: "activated",
      decidedAt: startedAt,
      decidedByRole: "marketing_manager",
      campaignId,
    });
  }

  // Deterministic Sales → Marketing review requests (demo data): two open requests at
  // HSR Layout (one high urgency) and one declined example at Whitefield, all on available
  // vehicles with a pending recommendation and no campaign.
  const reviewRequests: MarketingReviewRequest[] = [];
  const reviewRequestHistory: ReviewRequestHistoryRecord[] = [];
  const reviewCandidate = (dealershipId: string, skip: readonly string[]) =>
    recommendations.find((r) => {
      const v = vehicles.find((veh) => veh.id === r.vehicleId);
      if (!v || v.status !== "available" || v.dealershipId !== dealershipId) return false;
      if (r.status !== "pending" || skip.includes(v.id)) return false;
      if (campaigns.some((c) => c.vehicleId === v.id)) return false;
      const d = daysOf(v.id);
      return d >= 65 && d < 120;
    });
  const reviewSpecs = [
    {
      dealershipId: "hsr",
      urgency: "high" as const,
      reason: "Two test drives, no offer. Buyer feedback says the price looks high next to newer listings.",
      salesContext: "Price already cut once. Weekend footfall is strongest for SUVs.",
      daysAgo: 1,
      outcome: "open" as const,
    },
    {
      dealershipId: "hsr",
      urgency: "normal" as const,
      reason: "Ageing steadily with few online views; worth a social push before the next band.",
      salesContext: null,
      daysAgo: 2,
      outcome: "open" as const,
    },
    {
      dealershipId: "wfd",
      urgency: "normal" as const,
      reason: "Slow interest this month; requesting a promotion to lift enquiries.",
      salesContext: "A similar model sold last week without promotion.",
      daysAgo: 4,
      outcome: "declined" as const,
    },
  ];
  const usedReviewVehicles: string[] = [];
  for (const spec of reviewSpecs) {
    const rec = reviewCandidate(spec.dealershipId, usedReviewVehicles);
    if (!rec) continue;
    usedReviewVehicles.push(rec.vehicleId);
    const id = `mrr-${pad(reviewRequests.length + 1, 3)}`;
    const requestedAt = iso(daysAgo(now, spec.daysAgo, 12));
    const closedAt = spec.outcome === "declined" ? iso(daysAgo(now, spec.daysAgo - 1, 15)) : null;
    reviewRequests.push({
      id,
      vehicleId: rec.vehicleId,
      recommendationId: rec.id,
      status: spec.outcome,
      urgency: spec.urgency,
      reason: spec.reason,
      salesContext: spec.salesContext,
      requestedByRole: "sales_manager",
      requestedAt,
      closedAt,
      closedByRole: spec.outcome === "declined" ? "marketing_manager" : null,
      closeNote:
        spec.outcome === "declined"
          ? "Budget is committed to 90+ day stock this week; revisit if it reaches 90 days."
          : null,
      campaignId: null,
    });
    reviewRequestHistory.push({
      id: `rh-${id}-1`,
      requestId: id,
      vehicleId: rec.vehicleId,
      occurredAt: requestedAt,
      type: "requested",
      role: "sales_manager",
      note: spec.reason,
    });
    if (closedAt) {
      reviewRequestHistory.push({
        id: `rh-${id}-2`,
        requestId: id,
        vehicleId: rec.vehicleId,
        occurredAt: closedAt,
        type: "declined",
        role: "marketing_manager",
        note: "Budget is committed to 90+ day stock this week; revisit if it reaches 90 days.",
      });
    }
  }

  // Deterministic sold-stopped historical examples kept outside the 150 in-stock baseline.
  const soldHistoricalSpecs = [
    {
      dealershipId: "hsr",
      daysInStock: 78,
      activatedDaysAgo: 12,
      soldDaysAgo: 3,
      catalogueIndex: 2,
      year: 2022,
      mileageKm: 34000,
    },
    {
      dealershipId: "wfd",
      daysInStock: 104,
      activatedDaysAgo: 14,
      soldDaysAgo: 5,
      catalogueIndex: 5,
      year: 2021,
      mileageKm: 48000,
    },
  ] as const;

  for (const spec of soldHistoricalSpecs) {
    const dealership = DEALERSHIPS.find((d) => d.id === spec.dealershipId)!;
    const entry = CATALOGUE[spec.catalogueIndex % CATALOGUE.length];
    const added = daysAgo(now, spec.daysInStock, 9);
    const activatedAt = iso(daysAgo(now, spec.activatedDaysAgo, 11));
    const soldAt = iso(daysAgo(now, spec.soldDaysAgo, 16));
    const listPrice = Math.round(((entry.priceEur[0] + entry.priceEur[1]) / 2) / 50) * 50;
    const stockNo = (stockCounters.get(dealership.id) ?? 0) + 1;
    stockCounters.set(dealership.id, stockNo);

    const vehicleId = `veh-${pad(vehicles.length + 1, 3)}`;
    const rule = getAgeingRule(spec.daysInStock);

    const soldMfgYear = Math.min(spec.year, now.getFullYear());
    vehicles.push({
      id: vehicleId,
      stockReference: `${dealership.id.toUpperCase()}-${pad(stockNo, 3)}`,
      registration: `KA 03 MN ${pad(7100 + vehicles.length, 4)}`,
      make: entry.make,
      model: entry.model,
      year: soldMfgYear,
      manufacturingYear: soldMfgYear,
      category: entry.category,
      mileageKm: spec.mileageKm,
      priceEur: listPrice,
      dealershipId: dealership.id,
      status: "sold",
      dateAdded: toIsoDate(added),
    });

    inventoryHistory.push(
      {
        id: `ih-${vehicleId}-1`,
        vehicleId,
        occurredAt: iso(added),
        type: "added_to_stock",
        dealershipId: dealership.id,
        priceEur: listPrice,
      },
      {
        id: `ih-${vehicleId}-2`,
        vehicleId,
        occurredAt: soldAt,
        type: "status_changed",
        from: "available",
        to: "sold",
      },
    );

    const campaignId = `cmp-${pad(campaigns.length + 1, 3)}`;
    campaigns.push({
      id: campaignId,
      vehicleId,
      type: rule.action as CampaignType,
      dailyCostEur: rule.dailyCostEur,
      status: "stopped",
      createdAt: activatedAt,
      activatedAt,
      endedAt: soldAt,
    });

    campaignHistory.push(
      {
        id: `ch-${campaignId}-1`,
        campaignId,
        vehicleId,
        occurredAt: activatedAt,
        type: "activation_requested",
      },
      {
        id: `ch-${campaignId}-2`,
        campaignId,
        vehicleId,
        occurredAt: activatedAt,
        type: "activated",
      },
      {
        id: `ch-${campaignId}-3`,
        campaignId,
        vehicleId,
        occurredAt: soldAt,
        type: "stopped",
        note: "Vehicle marked as sold",
      },
    );

    recommendations.push({
      id: `rec-${pad(recommendations.length + 1, 3)}`,
      vehicleId,
      ageingCategory: rule.category,
      action: rule.action as CampaignType,
      channel: rule.channel,
      dailyCostEur: rule.dailyCostEur,
      reason: `In stock for ${spec.daysInStock} days, crossing the ${rule.minDays}-day threshold for ${rule.actionLabel}.`,
      status: "activated",
      createdAt: iso(daysAgo(now, spec.daysInStock - rule.minDays, 10)),
      decidedAt: activatedAt,
      decidedByRole: "marketing_manager",
      decisionNote: null,
      campaignId,
    });
  }

  const campaignFunnels: CampaignFunnelRecord[] = [];
  const enquiries: CampaignEnquiry[] = [];
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));

  campaigns.forEach((c, idx) => {
    const vehicle = vehicleById.get(c.vehicleId);
    if (!vehicle) return;

    const activatedDate = c.activatedAt ? new Date(c.activatedAt) : new Date(c.createdAt);
    const endDate = c.endedAt ? new Date(c.endedAt) : now;
    const reportingPeriod = `${toIsoDate(activatedDate)} to ${toIsoDate(endDate)}`;

    if (c.status === "activation_failed" || !c.activatedAt) {
      campaignFunnels.push({
        campaignId: c.id,
        impressions: 0,
        clicks: 0,
        reportingPeriod,
      });
      return;
    }

    const isTikTok = c.type === "enhanced_tiktok_promotion";
    const tier = idx % 3; // 0: strong, 1: average, 2: weak
    const baseImpressions = isTikTok
      ? tier === 0
        ? 4200
        : tier === 1
          ? 2600
          : 1400
      : tier === 0
        ? 2900
        : tier === 1
          ? 1850
          : 980;
    const impressions = baseImpressions + (idx % 7) * 140;
    const ctrFactor = tier === 0 ? 0.042 : tier === 1 ? 0.028 : 0.014;
    const clicks = Math.max(8, Math.round(impressions * ctrFactor));

    campaignFunnels.push({
      campaignId: c.id,
      impressions,
      clicks,
      reportingPeriod,
    });

    if (c.status === "stopped" && vehicle.status === "sold") {
      enquiries.push(
        {
          id: `enq-${pad(enquiries.length + 1, 3)}`,
          campaignId: c.id,
          vehicleId: vehicle.id,
          dealershipId: vehicle.dealershipId,
          createdAt: c.endedAt ?? c.activatedAt,
          status: "converted",
          attributedVehicleId: vehicle.id,
        },
        {
          id: `enq-${pad(enquiries.length + 2, 3)}`,
          campaignId: c.id,
          vehicleId: vehicle.id,
          dealershipId: vehicle.dealershipId,
          createdAt: c.activatedAt,
          status: "lost",
        },
      );
      if (idx % 2 === 0) {
        enquiries.push({
          id: `enq-${pad(enquiries.length + 3, 3)}`,
          campaignId: c.id,
          vehicleId: vehicle.id,
          dealershipId: vehicle.dealershipId,
          createdAt: c.activatedAt,
          status: "pending",
        });
      }
      return;
    }

    // Ensure some active/cancelled campaigns have zero enquiries and zero attributed sales.
    if (idx % 5 === 0) {
      return;
    }

    const enquiryCount = tier === 0 ? 3 : tier === 1 ? 2 : 1;
    for (let e = 0; e < enquiryCount; e++) {
      enquiries.push({
        id: `enq-${pad(enquiries.length + 1, 3)}`,
        campaignId: c.id,
        vehicleId: vehicle.id,
        dealershipId: vehicle.dealershipId,
        createdAt: c.activatedAt,
        status: e % 2 === 0 ? "pending" : "lost",
      });
    }
  });

  return {
    dealerships: [...DEALERSHIPS],
    vehicles,
    recommendations,
    campaigns,
    inventoryHistory,
    campaignHistory,
    campaignFunnels,
    enquiries,
    reviewRequests,
    reviewRequestHistory,
    processedIdempotencyKeys: [],
  };
}
