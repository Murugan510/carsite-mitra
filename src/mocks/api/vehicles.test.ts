import { describe, expect, it } from "vitest";

import { DEFAULT_INVENTORY_PARAMS } from "@/features/inventory/utils/search-params";
import { MockApiError } from "@/lib/mock-api";
import { getDaysInStock } from "@/lib/rules/ageing";
import { assessOlderModelRisk } from "@/lib/rules/older-model";

import { createSeed } from "../seed/create-seed";
import {
  cancelCampaignInDb,
  decideRecommendationInDb,
  getVehicleDetailInDb,
  retryCampaignInDb,
} from "./vehicle-detail";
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
    // Days stop at the sale date: added 104 / 78 days ago, sold 5 / 3 days ago.
    expect(sold.items.map((v) => v.daysInStock).sort((x, y) => x - y)).toEqual([75, 99]);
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
  it("freezes days in stock at the sale date", () => {
    const db = createSeed(now);
    const target = db.vehicles.find((v) => v.status === "available")!;
    const atSale = queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, search: target.stockReference }, now)
      .items[0].daysInStock;
    markVehicleSoldInDb(db, target.id, now);

    const tenDaysLater = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 10, 12);
    const later = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, status: "sold", search: target.stockReference },
      tenDaysLater,
    );
    expect(later.items[0].daysInStock).toBe(atSale);
  });

  it("throws 404 for unknown vehicle and 409 when already sold", () => {
    const db = createSeed(now);
    expect(() => markVehicleSoldInDb(db, "veh-999", now)).toThrow(/not found/);

    markVehicleSoldInDb(db, db.vehicles[0].id, now);
    expect(() => markVehicleSoldInDb(db, db.vehicles[0].id, now)).toThrow(/already sold/);
  });
});

describe("Stock views (former Risks and Promote pages)", () => {
  const all = (view: "at-risk" | "ready", db = createSeed(now)) =>
    queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, view, limit: 50 }, now);

  it("at-risk: in stock, 60+ days (59/60 boundary), incl. reserved; never sold", () => {
    const db = createSeed(now);
    const res = queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, view: "at-risk", limit: 50 }, now);
    // Boundary vehicle 0 is 59 days, boundary vehicle 1 is 60 days.
    expect(res.items.some((i) => i.id === db.vehicles[0].id)).toBe(false);
    expect(res.total).toBe(res.facets.viewCounts["at-risk"]);
    expect(res.items.every((i) => i.daysInStock >= 60 && i.status !== "sold")).toBe(true);
    expect(
      res.items.filter((i) => i.ageingCategory === "120+").every((i) => i.dailyCostEur === null),
    ).toBe(true);

    const reserved = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, view: "at-risk", status: "reserved", limit: 50 },
      now,
    );
    expect(reserved.total).toBeGreaterThan(0);
    expect(reserved.items.every((i) => i.status === "reserved")).toBe(true);

    const pending = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, view: "at-risk", recommendationStatus: "pending", limit: 50 },
      now,
    );
    expect(pending.items.every((i) => i.recommendationStatus === "pending")).toBe(true);

    const target = res.items[0];
    markVehicleSoldInDb(db, target.id, now);
    expect(all("at-risk", db).items.some((i) => i.id === target.id)).toBe(false);
  });

  it("ready: available, 60+ days, not rejected/deferred; a rejection removes the vehicle", () => {
    const db = createSeed(now);
    const before = all("ready", db);
    expect(before.total).toBeGreaterThan(0);
    expect(before.items.every((i) => i.status === "available" && i.daysInStock >= 60)).toBe(true);
    expect(
      before.items.every(
        (i) => i.recommendationStatus !== "rejected" && i.recommendationStatus !== "deferred",
      ),
    ).toBe(true);

    // Older Model alone never puts a vehicle in the queue.
    const youngOlderIds = new Set(
      db.vehicles
        .filter(
          (v) =>
            getDaysInStock(v.dateAdded, now) < 60 &&
            assessOlderModelRisk(v.manufacturingYear, now).isOlderModel,
        )
        .map((v) => v.id),
    );
    expect(youngOlderIds.size).toBeGreaterThan(0);
    expect(before.items.some((i) => youngOlderIds.has(i.id))).toBe(false);

    const target = before.items.find((i) => i.recommendationStatus === "pending")!;
    decideRecommendationInDb(
      db,
      {
        vehicleId: target.id,
        recommendationId: target.recommendationId!,
        decision: "reject",
        role: "dealer_admin",
        note: "Pricing review first",
      },
      now,
    );
    expect(all("ready", db).items.some((i) => i.id === target.id)).toBe(false);
    // Still visible in At risk, with its decision shown.
    const atRisk = all("at-risk", db).items.find((i) => i.id === target.id);
    expect(atRisk?.recommendationStatus).toBe("rejected");
  });

  it("computes canActivate for the requesting role with the same rule as the API", () => {
    const db = createSeed(now);
    const mkt = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, role: "marketing_manager", view: "ready", limit: 50 },
      now,
    );
    const sales = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, role: "sales_manager", view: "ready", limit: 50 },
      now,
    );
    expect(mkt.facets.dealerships).toHaveLength(3);
    expect(mkt.items.some((i) => i.canActivate)).toBe(true);
    expect(sales.items.every((i) => !i.canActivate)).toBe(true);
    // Vehicles with an active campaign stay in the queue but cannot be activated again.
    expect(
      mkt.items.filter((i) => i.campaignStatus === "active").every((i) => !i.canActivate),
    ).toBe(true);
  });

  it("supports activate -> failed -> retry -> cancel for Marketing Manager from the Ready view", () => {
    const db = createSeed(now);
    const res = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, role: "marketing_manager", view: "ready", limit: 50 },
      now,
    );
    // A 60–119 day vehicle: its cost comes from the brief, no budget needed.
    const target = res.items.find(
      (i) => i.canActivate && i.campaignStatus === null && i.ageingCategory !== "120+",
    )!;

    expect(() =>
      decideRecommendationInDb(
        db,
        {
          vehicleId: target.id,
          recommendationId: target.recommendationId!,
          decision: "activate",
          role: "marketing_manager",
          simulateFailure: true,
        },
        now,
      ),
    ).toThrow(MockApiError);

    const failedRow = queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, role: "marketing_manager", view: "ready", limit: 50 },
      now,
    ).items.find((i) => i.id === target.id)!;
    expect(failedRow.campaignStatus).toBe("activation_failed");
    expect(failedRow.canActivate).toBe(false);

    const retried = retryCampaignInDb(
      db,
      { campaignId: failedRow.campaignId!, role: "marketing_manager" },
      now,
    );
    expect(retried.campaigns[0].status).toBe("active");

    const cancelled = cancelCampaignInDb(
      db,
      { campaignId: failedRow.campaignId!, role: "marketing_manager" },
      now,
    );
    expect(cancelled.campaigns[0].status).toBe("cancelled");
    expect(getVehicleDetailInDb(db, target.id, now, "marketing_manager").vehicle.id).toBe(target.id);
  });

  it("returns 403 for an out-of-scope dealership in any view", () => {
    const db = createSeed(now);
    expect(() =>
      queryVehiclesInDb(
        db,
        { ...DEFAULT_INVENTORY_PARAMS, role: "sales_manager", view: "at-risk", dealershipId: "wfd" },
        now,
      ),
    ).toThrow(MockApiError);
  });
});
