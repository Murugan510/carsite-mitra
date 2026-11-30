import { describe, expect, it } from "vitest";

import { getNextAction, getRowStatus } from "./row-display";

const base = {
  status: "available" as const,
  daysInStock: 75,
  campaignStatus: null,
  recommendationStatus: "pending" as const,
};

describe("getRowStatus", () => {
  it("collapses vehicle, decision and campaign state into one label", () => {
    expect(getRowStatus({ ...base, campaignStatus: "active", recommendationStatus: "activated" }).label).toBe(
      "Promoting",
    );
    expect(getRowStatus({ ...base, campaignStatus: "activation_failed" }).label).toBe("Activation failed");
    expect(getRowStatus(base).label).toBe("Needs decision");
    expect(getRowStatus({ ...base, recommendationStatus: "rejected" }).label).toBe("Rejected");
    expect(getRowStatus({ ...base, recommendationStatus: "deferred" }).label).toBe("Deferred");
  });

  it("puts sold and reserved first, and treats under-60 days as plain Available (59/60 boundary)", () => {
    expect(getRowStatus({ ...base, status: "sold", campaignStatus: "active" }).label).toBe("Sold");
    expect(getRowStatus({ ...base, status: "reserved" }).label).toBe("Reserved");
    expect(getRowStatus({ ...base, daysInStock: 59 }).label).toBe("Available");
    expect(getRowStatus({ ...base, daysInStock: 60 }).label).toBe("Needs decision");
  });
});

describe("getNextAction", () => {
  it("recommends nothing for reserved vehicles: activation is blocked", () => {
    expect(getNextAction({ status: "reserved", ageingCategory: "120+", dailyCostEur: null })).toBeNull();
    expect(getNextAction({ status: "reserved", ageingCategory: "60-89", dailyCostEur: 50 })).toBeNull();
  });

  it("recommends nothing for sold vehicles, whatever their band", () => {
    expect(getNextAction({ status: "sold", ageingCategory: "90-119", dailyCostEur: 100 })).toBeNull();
    expect(getNextAction({ status: "sold", ageingCategory: "120+", dailyCostEur: null })).toBeNull();
  });

  it("shows channel and stated cost per band", () => {
    expect(getNextAction({ status: "available", ageingCategory: "0-59", dailyCostEur: null })).toEqual({
      label: "Monitor",
      cost: "No paid promotion",
      escalation: false,
    });
    expect(getNextAction({ status: "available", ageingCategory: "60-89", dailyCostEur: 50 })?.label).toBe("Social media");
    expect(getNextAction({ status: "available", ageingCategory: "90-119", dailyCostEur: 100 })?.label).toBe("TikTok");
  });

  it("offers an upgrade when the active campaign is for a lower band", () => {
    expect(
      getNextAction({
        status: "available",
        ageingCategory: "90-119",
        dailyCostEur: 100,
        upgradeTo: "enhanced_tiktok_promotion",
      }),
    ).toEqual({ label: "Upgrade to TikTok", cost: "€100/day", escalation: false, upgrade: true });
    expect(
      getNextAction({
        status: "available",
        ageingCategory: "120+",
        dailyCostEur: null,
        upgradeTo: "escalated_intervention",
      })?.label,
    ).toBe("Upgrade to escalated");
  });

  it("marks 120+ as an escalation whose budget is set at activation", () => {
    expect(getNextAction({ status: "available", ageingCategory: "120+", dailyCostEur: null })).toEqual({
      label: "Escalate",
      cost: "Budget set at activation",
      escalation: true,
    });
  });
});
