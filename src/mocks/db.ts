import { createSeed, type SeedData } from "./seed/create-seed";

/**
 * In-memory mock database: current-state entities plus append-only history.
 * Browser-side singleton, seeded deterministically, reset on page reload.
 * Only mock API handlers in `src/mocks/api` may read or mutate it.
 */
export type MockDb = SeedData;

let db: MockDb | undefined;

export function getDb(): MockDb {
  db ??= createSeed(new Date());
  return db;
}

/** Test helper: replace the DB with a fresh seed for a fixed date. */
export function resetDb(now: Date = new Date()): MockDb {
  db = createSeed(now);
  return db;
}

/**
 * Sale time per sold vehicle, read from the append-only inventory history
 * (the latest `status_changed` to `sold`). Not stored on the vehicle.
 */
export function getSoldAtByVehicle(db: MockDb): Map<string, Date> {
  const soldAt = new Map<string, Date>();
  for (const h of db.inventoryHistory) {
    if (h.type !== "status_changed" || h.to !== "sold") continue;
    const at = new Date(h.occurredAt);
    const prev = soldAt.get(h.vehicleId);
    if (!prev || at > prev) soldAt.set(h.vehicleId, at);
  }
  return soldAt;
}

/**
 * End point for days in stock: the sale date for sold vehicles (so the count
 * stops when the car leaves stock), otherwise `now`.
 */
export function getDaysInStockEnd(
  vehicle: { id: string; status: string },
  soldAt: Map<string, Date>,
  now: Date,
): Date {
  return vehicle.status === "sold" ? (soldAt.get(vehicle.id) ?? now) : now;
}
