import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_CAMPAIGN_PARAMS } from "@/features/campaigns/utils/search-params";
import { DEFAULT_INVENTORY_PARAMS } from "@/features/inventory/utils/search-params";
import { DEFAULT_SALES_HEALTH_CRITERIA } from "@/features/sales-health/utils/search-params";

import {
  campaignKeys,
  dashboardKeys,
  inventoryKeys,
  performanceKeys,
  invalidateAfterCampaignOrVehicleChange,
  salesHealthKeys,
  vehicleDetailKeys,
} from "./query-keys";

describe("invalidateAfterCampaignOrVehicleChange", () => {
  it("invalidates every module cache, optionally skipping one already written", () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");

    invalidateAfterCampaignOrVehicleChange(client);
    expect(spy).toHaveBeenCalledTimes(7);

    spy.mockClear();
    invalidateAfterCampaignOrVehicleChange(client, [vehicleDetailKeys.all]);
    expect(spy).toHaveBeenCalledTimes(6);
    expect(spy).not.toHaveBeenCalledWith({ queryKey: vehicleDetailKeys.all });
  });
});

describe("role-scoped query keys", () => {
  it("isolates cache keys across Dealer Admin, Sales Manager, and Marketing Manager", () => {
    expect(dashboardKeys.overview("dealer_admin")).not.toEqual(
      dashboardKeys.overview("sales_manager"),
    );
    expect(dashboardKeys.overview("sales_manager")).not.toEqual(
      dashboardKeys.overview("marketing_manager"),
    );

    expect(
      inventoryKeys.list({ ...DEFAULT_INVENTORY_PARAMS, role: "dealer_admin" }),
    ).not.toEqual(
      inventoryKeys.list({ ...DEFAULT_INVENTORY_PARAMS, role: "sales_manager" }),
    );

    expect(vehicleDetailKeys.detail("veh-001", "dealer_admin")).not.toEqual(
      vehicleDetailKeys.detail("veh-001", "sales_manager"),
    );

    expect(
      campaignKeys.list({ ...DEFAULT_CAMPAIGN_PARAMS, role: "sales_manager" }),
    ).not.toEqual(
      campaignKeys.list({ ...DEFAULT_CAMPAIGN_PARAMS, role: "marketing_manager" }),
    );
    expect(campaignKeys.detail("cmp-001", "sales_manager")).not.toEqual(
      campaignKeys.detail("cmp-001", "marketing_manager"),
    );

    expect(performanceKeys.overview("dealer_admin")).not.toEqual(
      performanceKeys.overview("sales_manager"),
    );
    expect(performanceKeys.campaign("cmp-001", "sales_manager")).not.toEqual(
      performanceKeys.campaign("cmp-001", "dealer_admin"),
    );

    expect(
      salesHealthKeys.list({ ...DEFAULT_SALES_HEALTH_CRITERIA, role: "sales_manager" }),
    ).not.toEqual(
      salesHealthKeys.list({ ...DEFAULT_SALES_HEALTH_CRITERIA, role: "marketing_manager" }),
    );
  });
});
