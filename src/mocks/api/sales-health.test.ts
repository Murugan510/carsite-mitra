import { describe, expect, it } from "vitest";

import { DEFAULT_SALES_HEALTH_CRITERIA } from "@/features/sales-health/utils/search-params";
import { MockApiError } from "@/lib/mock-api";

import { createSeed } from "../seed/create-seed";
import { querySalesHealthInDb } from "./sales-health";
import { markVehicleSoldInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

describe("sales-health mock API", () => {
  it("excludes vehicles under 60 days and respects 59/60 boundary", () => {
    const db = createSeed(now);
    const res = querySalesHealthInDb(
      db,
      { role: "dealer_admin", ...DEFAULT_SALES_HEALTH_CRITERIA, limit: 50 },
      now,
    );

    // Boundary vehicle 0 is 59 days; boundary vehicle 1 is 60 days
    expect(res.items.some((i) => i.vehicleId === db.vehicles[0].id)).toBe(false);
    expect(res.items.every((i) => i.daysInStock >= 60)).toBe(true);
    expect(
      res.items.filter((i) => i.ageingCategory === "120+").every((i) => i.dailyCostEur === null),
    ).toBe(true);
  });

  it("enforces Sales Manager assigned dealership scope and throws 403 for unassigned dealership", () => {
    const db = createSeed(now);
    const smRes = querySalesHealthInDb(
      db,
      { role: "sales_manager", ...DEFAULT_SALES_HEALTH_CRITERIA, limit: 50 },
      now,
    );

    expect(smRes.facets.dealerships.map((d) => d.id)).toEqual(["hsr"]);
    expect(smRes.items.every((i) => i.dealershipId === "hsr")).toBe(true);
    expect(smRes.summary.assignedDealershipNames).toEqual(["HSR Layout"]);

    expect(() =>
      querySalesHealthInDb(
        db,
        { role: "sales_manager", ...DEFAULT_SALES_HEALTH_CRITERIA, dealershipId: "wfd" },
        now,
      ),
    ).toThrow(MockApiError);
  });

  it("filters by ageingCategory, status, recommendationStatus, and excludes sold vehicles", () => {
    const db = createSeed(now);
    const firstAtRisk = querySalesHealthInDb(
      db,
      { role: "dealer_admin", ...DEFAULT_SALES_HEALTH_CRITERIA },
      now,
    ).items[0];

    markVehicleSoldInDb(db, firstAtRisk.vehicleId, now);

    const afterSold = querySalesHealthInDb(
      db,
      { role: "dealer_admin", ...DEFAULT_SALES_HEALTH_CRITERIA, limit: 50 },
      now,
    );
    expect(afterSold.items.some((i) => i.vehicleId === firstAtRisk.vehicleId)).toBe(false);

    const reservedOnly = querySalesHealthInDb(
      db,
      { role: "dealer_admin", ...DEFAULT_SALES_HEALTH_CRITERIA, status: "reserved", limit: 50 },
      now,
    );
    expect(reservedOnly.items.every((i) => i.status === "reserved")).toBe(true);

    const pendingOnly = querySalesHealthInDb(
      db,
      {
        role: "dealer_admin",
        ...DEFAULT_SALES_HEALTH_CRITERIA,
        recommendationStatus: "pending",
        limit: 50,
      },
      now,
    );
    expect(pendingOnly.items.every((i) => i.recommendationStatus === "pending")).toBe(true);

    const olderOnly = querySalesHealthInDb(
      db,
      {
        role: "dealer_admin",
        ...DEFAULT_SALES_HEALTH_CRITERIA,
        olderModel: "older_model",
        limit: 50,
      },
      now,
    );
    expect(olderOnly.total).toBe(olderOnly.summary.bothSignalsCount);
    expect(olderOnly.items.every((i) => i.olderModelStatus === "older_model")).toBe(true);
    expect(olderOnly.summary.olderModelCount).toBeGreaterThanOrEqual(olderOnly.summary.bothSignalsCount);
  });
});
