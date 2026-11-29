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
