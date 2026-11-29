import { getAgeingRule, toIsoDate } from "@/lib/rules/ageing";
import type {
  Campaign,
  CampaignHistoryRecord,
  CampaignType,
  Dealership,
  InventoryHistoryRecord,
  IsoDateTime,
  Recommendation,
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
  { weight: 0.55, min: 0, max: 59 },
  { weight: 0.2, min: 60, max: 89 },
  { weight: 0.14, min: 90, max: 119 },
  { weight: 0.11, min: 120, max: 200 },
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
    const vehicle: Vehicle = {
      id,
      stockReference: `${dealership.id.toUpperCase()}-${pad(stockNo, 3)}`,
      registration: `KA ${pad(rng.int(1, 53), 2)} ${String.fromCharCode(65 + rng.int(0, 25), 65 + rng.int(0, 25))} ${pad(rng.int(1, 9999), 4)}`,
      make: entry.make,
      model: entry.model,
      year: rng.int(2016, 2024),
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

  return {
    dealerships: [...DEALERSHIPS],
    vehicles,
    recommendations,
    campaigns,
    inventoryHistory,
    campaignHistory,
    processedIdempotencyKeys: [],
  };
}
