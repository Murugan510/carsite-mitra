import { describe, expect, it } from "vitest";

import {
  buildCampaignSearchParams,
  DEFAULT_CAMPAIGN_PARAMS,
  hasActiveCampaignFilters,
  parseCampaignSearchParams,
} from "./search-params";

describe("parseCampaignSearchParams", () => {
  it("returns defaults for empty params", () => {
    expect(parseCampaignSearchParams(new URLSearchParams())).toEqual(DEFAULT_CAMPAIGN_PARAMS);
  });

  it("parses valid query parameters and falls back on invalid ones", () => {
    const valid = parseCampaignSearchParams(
      new URLSearchParams(
        "search=Creta&dealershipId=hsr&status=activation_failed&channel=TikTok&sortBy=dailyCostEur&sortOrder=asc&page=2&limit=20",
      ),
    );
    expect(valid).toEqual({
      search: "Creta",
      dealershipId: "hsr",
      status: "activation_failed",
      channel: "TikTok",
      sortBy: "dailyCostEur",
      sortOrder: "asc",
      page: 2,
      limit: 20,
    });

    const invalid = parseCampaignSearchParams(
      new URLSearchParams("status=bogus&sortBy=nope&sortOrder=side&page=0&limit=99"),
    );
    expect(invalid).toEqual(DEFAULT_CAMPAIGN_PARAMS);
  });

  it("serializes non-default params and detects active filters", () => {
    const params = { ...DEFAULT_CAMPAIGN_PARAMS, status: "active" as const, page: 2 };
    expect(buildCampaignSearchParams(params).toString()).toBe("status=active&page=2");
    expect(hasActiveCampaignFilters(params)).toBe(true);
    expect(hasActiveCampaignFilters(DEFAULT_CAMPAIGN_PARAMS)).toBe(false);
  });
});
