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
      ...DEFAULT_INVENTORY_PARAMS,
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

describe("stock view param", () => {
  it("opens each role on its default view and keeps an explicit view", () => {
    const empty = new URLSearchParams();
    expect(parseInventorySearchParams(empty, "dealer_admin").view).toBe("all");
    expect(parseInventorySearchParams(empty, "sales_manager").view).toBe("at-risk");
    expect(parseInventorySearchParams(empty, "marketing_manager").view).toBe("ready");
    expect(parseInventorySearchParams(new URLSearchParams("view=ready"), "sales_manager").view).toBe(
      "ready",
    );
    expect(parseInventorySearchParams(new URLSearchParams("view=bogus"), "sales_manager").view).toBe(
      "at-risk",
    );
  });

  it("omits the view from the URL only when it is the role's default", () => {
    const base = { ...DEFAULT_INVENTORY_PARAMS, role: "marketing_manager" as const };
    expect(buildInventorySearchParams({ ...base, view: "ready" }).toString()).toBe("");
    expect(buildInventorySearchParams({ ...base, view: "at-risk" }).toString()).toBe("view=at-risk");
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

describe("URL filters without a control in the current view are ignored", () => {
  it("drops status in Ready, decision outside At risk, 0–59 outside All, and olderModel", () => {
    const parse = (qs: string) => parseInventorySearchParams(new URLSearchParams(qs));
    expect(parse("view=ready&status=reserved").status).toBeUndefined();
    expect(parse("view=at-risk&status=sold").status).toBeUndefined();
    expect(parse("view=all&status=sold").status).toBe("sold");
    expect(parse("view=ready&recommendationStatus=rejected").recommendationStatus).toBeUndefined();
    expect(parse("view=at-risk&recommendationStatus=rejected").recommendationStatus).toBe("rejected");
    expect(parse("view=ready&ageingCategory=0-59").ageingCategory).toBeUndefined();
    expect(parse("olderModel=older_model").olderModel).toBeUndefined();
    expect(hasActiveInventoryFilters(parse("view=ready&status=reserved"))).toBe(false);
  });
});
