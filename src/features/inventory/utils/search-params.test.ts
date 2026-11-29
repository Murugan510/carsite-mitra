import { describe, expect, it } from "vitest";

import {
  buildInventorySearchParams,
  DEFAULT_INVENTORY_PARAMS,
  hasActiveInventoryFilters,
  parseInventorySearchParams,
} from "./search-params";

describe("parseInventorySearchParams", () => {
  it("returns defaults for empty params", () => {
    expect(parseInventorySearchParams(new URLSearchParams())).toEqual(DEFAULT_INVENTORY_PARAMS);
  });

  it("parses valid query parameters", () => {
    const parsed = parseInventorySearchParams(
      new URLSearchParams(
        "search=Creta&dealershipId=hsr&status=reserved&ageingCategory=90-119&make=Hyundai&sortBy=priceEur&sortOrder=asc&page=3&limit=20",
      ),
    );
    expect(parsed).toEqual({
      search: "Creta",
      dealershipId: "hsr",
      status: "reserved",
      ageingCategory: "90-119",
      make: "Hyundai",
      sortBy: "priceEur",
      sortOrder: "asc",
      page: 3,
      limit: 20,
    });
  });

  it("falls back to safe defaults for invalid values", () => {
    const parsed = parseInventorySearchParams(
      new URLSearchParams(
        "status=unknown&ageingCategory=30-45&sortBy=invalid&sortOrder=sideways&page=-2&limit=99",
      ),
    );
    expect(parsed).toEqual(DEFAULT_INVENTORY_PARAMS);
  });
});

describe("buildInventorySearchParams", () => {
  it("omits default values to keep URLs clean", () => {
    expect(buildInventorySearchParams(DEFAULT_INVENTORY_PARAMS).toString()).toBe("");
  });

  it("serializes non-default params and detects active filters", () => {
    const params = {
      ...DEFAULT_INVENTORY_PARAMS,
      dealershipId: "wfd",
      page: 2,
      limit: 50 as const,
    };
    expect(buildInventorySearchParams(params).toString()).toBe(
      "dealershipId=wfd&page=2&limit=50",
    );
    expect(hasActiveInventoryFilters(params)).toBe(true);
    expect(hasActiveInventoryFilters(DEFAULT_INVENTORY_PARAMS)).toBe(false);
  });
});
