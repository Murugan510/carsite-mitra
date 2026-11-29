import { describe, expect, it } from "vitest";

import { DEFAULT_INVENTORY_PARAMS } from "@/features/inventory/utils/search-params";

import { createSeed } from "../seed/create-seed";
import { markVehicleSoldInDb, queryVehiclesInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

describe("queryVehiclesInDb", () => {
  const db = createSeed(now);

  it("defaults to current stock and exposes sold vehicles only via the status filter", () => {
    const stock = queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, limit: 50 }, now);
    expect(stock.total).toBe(150);
    expect(stock.items.every((v) => v.status !== "sold")).toBe(true);

    const sold = queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, status: "sold" }, now);
    expect(sold.total).toBe(2);
    expect(sold.items.every((v) => v.status === "sold")).toBe(true);
  });

  it("paginates across the full dataset", () => {
    const page1 = queryVehiclesInDb(db, DEFAULT_INVENTORY_PARAMS, now);
    expect(page1.total).toBe(150);
    expect(page1.page).toBe(1);
    expect(page1.pageSize).toBe(10);
    expect(page1.items).toHaveLength(10);
    expect(page1.facets.dealerships).toHaveLength(3);
    expect(page1.facets.makes.length).toBeGreaterThan(0);

    // All four combinations of Stock Ageing (60+ days) and Older Model (5+ yrs) exist in-stock.
    const band0to59 = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, ageingCategory: "0-59", limit: 50 },
      now,
    ).items.filter((v) => v.status !== "sold");
    const aged60Plus = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, limit: 50 },
      now,
    ).items.filter((v) => v.status !== "sold" && v.daysInStock >= 60);
    expect(band0to59.some((v) => v.olderModelStatus === "not_older")).toBe(true);
    expect(band0to59.some((v) => v.olderModelStatus === "older_model")).toBe(true);
    expect(aged60Plus.some((v) => v.olderModelStatus === "not_older")).toBe(true);
    expect(aged60Plus.some((v) => v.olderModelStatus === "older_model")).toBe(true);

    const olderOnly = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, olderModel: "older_model", limit: 50 },
      now,
    );
    expect(olderOnly.total).toBeGreaterThan(0);
    expect(olderOnly.items.every((v) => v.olderModelStatus === "older_model")).toBe(true);

    const page50 = queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, limit: 50, page: 2 }, now);
    expect(page50.items).toHaveLength(50);
    expect(page50.page).toBe(2);
  });

  it("filters by dealership, status, ageing category, make, and search text", () => {
    const hsr = queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, dealershipId: "hsr" }, now);
    expect(hsr.total).toBe(58);
    expect(hsr.items.every((v) => v.dealershipId === "hsr")).toBe(true);

    const aged120 = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, ageingCategory: "120+", limit: 50 },
      now,
    );
    expect(aged120.total).toBeGreaterThan(0);
    expect(aged120.items.every((v) => v.daysInStock >= 120 && v.dailyCostEur === null)).toBe(true);

    const searchSample = db.vehicles[0];
    const byRef = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, search: searchSample.stockReference },
      now,
    );
    expect(byRef.total).toBe(1);
    expect(byRef.items[0].id).toBe(searchSample.id);
  });

  it("sorts across the full dataset before paginating", () => {
    const asc = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, sortBy: "priceEur", sortOrder: "asc", limit: 50 },
      now,
    );
    for (let i = 1; i < asc.items.length; i++) {
      expect(asc.items[i].priceEur).toBeGreaterThanOrEqual(asc.items[i - 1].priceEur);
    }
  });

  it("clamps out-of-range page numbers safely", () => {
    const result = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, dealershipId: "inr", page: 99, limit: 20 },
      now,
    );
    expect(result.total).toBe(40);
    expect(result.page).toBe(2);
    expect(result.items).toHaveLength(20);
  });
});

describe("markVehicleSoldInDb", () => {
  it("throws 404 for unknown vehicle and 409 when already sold", () => {
    const db = createSeed(now);
    expect(() => markVehicleSoldInDb(db, "veh-999", now)).toThrow(/not found/);

    markVehicleSoldInDb(db, db.vehicles[0].id, now);
    expect(() => markVehicleSoldInDb(db, db.vehicles[0].id, now)).toThrow(/already sold/);
  });
});
