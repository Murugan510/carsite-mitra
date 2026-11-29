import { describe, expect, it } from "vitest";

import {
  buildSalesHealthSearchParams,
  DEFAULT_SALES_HEALTH_CRITERIA,
  hasActiveSalesHealthFilters,
  parseSalesHealthSearchParams,
} from "./search-params";

describe("parseSalesHealthSearchParams", () => {
  it("returns defaults for empty params", () => {
    expect(parseSalesHealthSearchParams(new URLSearchParams(), "dealer_admin")).toEqual({
      role: "dealer_admin",
      ...DEFAULT_SALES_HEALTH_CRITERIA,
    });
  });

  it("parses valid filters and falls back on invalid values", () => {
    const valid = parseSalesHealthSearchParams(
      new URLSearchParams(
        "search=Creta&dealershipId=hsr&ageingCategory=120%2B&status=reserved&recommendationStatus=deferred&page=2&limit=20",
      ),
      "sales_manager",
    );
    expect(valid).toEqual({
      role: "sales_manager",
      search: "Creta",
      dealershipId: "hsr",
      ageingCategory: "120+",
      status: "reserved",
      recommendationStatus: "deferred",
      page: 2,
      limit: 20,
    });

    const invalid = parseSalesHealthSearchParams(
      new URLSearchParams("ageingCategory=0-59&status=sold&recommendationStatus=bad&page=0&limit=99"),
      "dealer_admin",
    );
    expect(invalid).toEqual({
      role: "dealer_admin",
      ...DEFAULT_SALES_HEALTH_CRITERIA,
    });
  });

  it("serializes non-default params and detects active filters", () => {
    const params = {
      role: "dealer_admin" as const,
      ...DEFAULT_SALES_HEALTH_CRITERIA,
      ageingCategory: "90-119" as const,
      page: 3,
    };
    expect(buildSalesHealthSearchParams(params).toString()).toBe("ageingCategory=90-119&page=3");
    expect(hasActiveSalesHealthFilters(params)).toBe(true);
    expect(
      hasActiveSalesHealthFilters({ role: "dealer_admin", ...DEFAULT_SALES_HEALTH_CRITERIA }),
    ).toBe(false);
  });
});
