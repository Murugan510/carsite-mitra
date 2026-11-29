import { describe, expect, it } from "vitest";

import { evaluateRecommendationDecision, explainVehicleFlag } from "./recommendation";

describe("explainVehicleFlag", () => {
  it("respects the 59/60, 89/90, and 119/120 threshold boundaries", () => {
    const d59 = explainVehicleFlag({
      daysInStock: 59,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: null,
    });
    expect(d59.flagged).toBe(false);
    expect(d59.ageingCategory).toBe("0-59");

    const d60 = explainVehicleFlag({
      daysInStock: 60,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d60.flagged).toBe(true);
    expect(d60.ageingCategory).toBe("60-89");

    const d89 = explainVehicleFlag({
      daysInStock: 89,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d89.ageingCategory).toBe("60-89");

    const d90 = explainVehicleFlag({
      daysInStock: 90,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d90.ageingCategory).toBe("90-119");

    const d119 = explainVehicleFlag({
      daysInStock: 119,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d119.ageingCategory).toBe("90-119");

    const d120 = explainVehicleFlag({
      daysInStock: 120,
      status: "available",
      hasActiveCampaign: false,
      recommendationStatus: "pending",
    });
    expect(d120.flagged).toBe(true);
    expect(d120.ageingCategory).toBe("120+");
  });

  it("unflags vehicles with an active campaign or sold status", () => {
    expect(
      explainVehicleFlag({
        daysInStock: 95,
        status: "available",
        hasActiveCampaign: true,
        recommendationStatus: "activated",
      }).flagged,
    ).toBe(false);

    expect(
      explainVehicleFlag({
        daysInStock: 95,
        status: "sold",
        hasActiveCampaign: false,
        recommendationStatus: "pending",
      }).flagged,
    ).toBe(false);
  });
});

describe("evaluateRecommendationDecision", () => {
  it("blocks activation when vehicle is reserved or sold", () => {
    const reserved = evaluateRecommendationDecision({
      vehicleStatus: "reserved",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "activate",
      role: "dealer_admin",
    });
    expect(reserved.allowed).toBe(false);
    expect(reserved.errorStatus).toBe(409);

    const sold = evaluateRecommendationDecision({
      vehicleStatus: "sold",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "activate",
      role: "dealer_admin",
    });
    expect(sold.allowed).toBe(false);
    expect(sold.errorStatus).toBe(409);
  });

  it("enforces role permissions and duplicate activation prevention", () => {
    const salesActivate = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "activate",
      role: "sales_manager",
    });
    expect(salesActivate.allowed).toBe(false);
    expect(salesActivate.errorStatus).toBe(403);

    const marketingReject = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: false,
      recommendationStatus: "pending",
      decision: "reject",
      role: "marketing_manager",
    });
    expect(marketingReject.allowed).toBe(false);
    expect(marketingReject.errorStatus).toBe(403);

    const duplicate = evaluateRecommendationDecision({
      vehicleStatus: "available",
      daysInStock: 75,
      hasActiveCampaign: true,
      recommendationStatus: "activated",
      decision: "activate",
      role: "dealer_admin",
    });
    expect(duplicate.allowed).toBe(false);
    expect(duplicate.errorStatus).toBe(409);
  });
});
