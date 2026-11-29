import { describe, expect, it } from "vitest";

import { getDaysInStock } from "@/lib/rules/ageing";

import { createSeed } from "../seed/create-seed";
import { buildDashboardOverview } from "./dashboard";

const now = new Date(2026, 10, 29, 12);

describe("seed data", () => {
  const seed = createSeed(now);

  it("has 150 vehicles split evenly across 3 dealerships", () => {
    expect(seed.vehicles).toHaveLength(150);
    for (const d of seed.dealerships) {
      expect(seed.vehicles.filter((v) => v.dealershipId === d.id)).toHaveLength(50);
    }
  });

  it("is deterministic for the same date", () => {
    expect(createSeed(now)).toEqual(seed);
  });

  it("gives every vehicle an added_to_stock history record", () => {
    for (const v of seed.vehicles) {
      expect(seed.inventoryHistory.some((h) => h.vehicleId === v.id && h.type === "added_to_stock")).toBe(true);
    }
  });

  it("only seeds campaigns with a stated cost", () => {
    for (const c of seed.campaigns) expect(c.dailyCostEur).not.toBeNull();
  });
});

describe("buildDashboardOverview", () => {
  const db = createSeed(now);
  const overview = buildDashboardOverview(db, now);

  it("counts in-stock vehicles and ageing buckets consistently", () => {
    const bucketTotal = overview.ageing.reduce((sum, b) => sum + b.count, 0);
    expect(overview.totals.inStock).toBe(150);
    expect(bucketTotal).toBe(overview.totals.inStock);
    expect(overview.totals.available + overview.totals.reserved).toBe(overview.totals.inStock);
  });

  it("computes average days in stock across in-stock vehicles", () => {
    const days = db.vehicles.map((v) => getDaysInStock(v.dateAdded, now));
    const expected = Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10;
    expect(overview.totals.averageDaysInStock).toBe(expected);
  });

  it("dealership totals add up to the group totals", () => {
    const sum = (key: "inStock" | "requiringAttention" | "activeCampaigns") =>
      overview.dealerships.reduce((acc, d) => acc + d[key], 0);
    expect(sum("inStock")).toBe(overview.totals.inStock);
    expect(sum("requiringAttention")).toBe(overview.totals.requiringAttention);
    expect(sum("activeCampaigns")).toBe(overview.totals.activeCampaigns);
  });

  it("excludes sold vehicles and vehicles with an active campaign from attention", () => {
    db.vehicles[0].status = "sold";
    const after = buildDashboardOverview(db, now);
    expect(after.totals.inStock).toBe(149);

    const activeIds = new Set(db.campaigns.filter((c) => c.status === "active").map((c) => c.vehicleId));
    for (const item of after.attentionQueue) {
      expect(activeIds.has(item.vehicleId)).toBe(false);
      expect(item.daysInStock).toBeGreaterThanOrEqual(60);
    }
  });

  it("never invents a cost for the 120+ band", () => {
    expect(overview.ageing.find((b) => b.category === "120+")?.dailyCostEur).toBeNull();
  });
});
