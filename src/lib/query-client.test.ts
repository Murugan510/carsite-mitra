import { describe, expect, it } from "vitest";

import { MockApiError } from "./mock-api";
import { shouldRetryQuery } from "./query-client";

describe("shouldRetryQuery", () => {
  it("never retries client errors (400–499), so 403/404 show at once", () => {
    for (const status of [400, 403, 404, 409, 422]) {
      expect(shouldRetryQuery(0, new MockApiError("x", status))).toBe(false);
    }
  });

  it("retries transient failures at most twice", () => {
    expect(shouldRetryQuery(0, new MockApiError("down", 503))).toBe(true);
    expect(shouldRetryQuery(1, new Error("network"))).toBe(true);
    expect(shouldRetryQuery(2, new MockApiError("down", 503))).toBe(false);
  });
});
