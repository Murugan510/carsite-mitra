import { describe, expect, it } from "vitest";

import type { Campaign, CampaignEnquiry, Vehicle } from "@/types/domain";

import {
  calculateCampaignSpendEur,
  computeCampaignFunnel,
  finalizeFunnelMetrics,
} from "./funnel";

const baseVehicle: Vehicle = {
  id: "veh-151",
  stockReference: "HSR-059",
  registration: "KA 03 MN 7250",
  make: "Hyundai",
  model: "Creta",
  year: 2022,
  manufacturingYear: 2022,
  category: "SUV",
  mileageKm: 34000,
  priceEur: 14500,
  dealershipId: "hsr",
  status: "sold",
  dateAdded: "2026-09-12",
};

const baseCampaign: Campaign = {
  id: "cmp-900",
  vehicleId: "veh-151",
  type: "social_media_promotion",
  dailyCostEur: 50,
  status: "stopped",
  createdAt: "2026-11-17T11:00:00.000Z",
  activatedAt: "2026-11-17T11:00:00.000Z",
  endedAt: "2026-11-26T16:00:00.000Z",
};

describe("finalizeFunnelMetrics", () => {
  it("computes CTR, click-to-enquiry, resolved-enquiry conversion, and cost metrics", () => {
    const metrics = finalizeFunnelMetrics({
      impressions: 2000,
      clicks: 100,
      pendingEnquiries: 2,
      convertedEnquiries: 1,
      lostEnquiries: 3,
      attributedSales: 1,
      campaignSpendEur: 450,
      reportingPeriod: "2026-11-17 to 2026-11-26",
    });

    expect(metrics.enquiries).toBe(6);
    expect(metrics.resolvedEnquiries).toBe(4);
    expect(metrics.clickThroughRatePct).toBe(5);
    expect(metrics.clickToEnquiryRatePct).toBe(6);
    expect(metrics.resolvedEnquiryConversionPct).toBe(25);
    expect(metrics.costPerEnquiryEur).toBe(75);
    expect(metrics.costPerAttributedSaleEur).toBe(450);
  });

  it("handles zero denominators safely with null instead of Infinity or NaN", () => {
    const zeroAll = finalizeFunnelMetrics({
      impressions: 0,
      clicks: 0,
      pendingEnquiries: 0,
      convertedEnquiries: 0,
      lostEnquiries: 0,
      attributedSales: 0,
      campaignSpendEur: 100,
      reportingPeriod: null,
    });

    expect(zeroAll.clickThroughRatePct).toBeNull();
    expect(zeroAll.clickToEnquiryRatePct).toBeNull();
    expect(zeroAll.resolvedEnquiryConversionPct).toBeNull();
    expect(zeroAll.costPerEnquiryEur).toBeNull();
    expect(zeroAll.costPerAttributedSaleEur).toBeNull();
  });
});

describe("computeCampaignFunnel attribution and integrity", () => {
  it("excludes unattributed sales, invalid relationships, and duplicate vehicle attribution", () => {
    const enquiries: CampaignEnquiry[] = [
      // Valid converted
      {
        id: "e1",
        campaignId: "cmp-900",
        vehicleId: "veh-151",
        dealershipId: "hsr",
        createdAt: "2026-11-20T10:00:00.000Z",
        status: "converted",
        attributedVehicleId: "veh-151",
      },
      // Duplicate converted for same sold vehicle -> must not double-count
      {
        id: "e2",
        campaignId: "cmp-900",
        vehicleId: "veh-151",
        dealershipId: "hsr",
        createdAt: "2026-11-21T10:00:00.000Z",
        status: "converted",
        attributedVehicleId: "veh-151",
      },
      // Mismatched dealership -> invalid relationship
      {
        id: "e3",
        campaignId: "cmp-900",
        vehicleId: "veh-151",
        dealershipId: "wfd",
        createdAt: "2026-11-22T10:00:00.000Z",
        status: "lost",
      },
      // Valid pending & lost
      {
        id: "e4",
        campaignId: "cmp-900",
        vehicleId: "veh-151",
        dealershipId: "hsr",
        createdAt: "2026-11-22T10:00:00.000Z",
        status: "pending",
      },
      {
        id: "e5",
        campaignId: "cmp-900",
        vehicleId: "veh-151",
        dealershipId: "hsr",
        createdAt: "2026-11-23T10:00:00.000Z",
        status: "lost",
      },
    ];

    const attributed = new Set<string>();
    const res = computeCampaignFunnel({
      campaign: baseCampaign,
      vehicle: baseVehicle,
      daysActive: 9,
      funnelRecord: {
        campaignId: "cmp-900",
        impressions: 2500,
        clicks: 100,
        reportingPeriod: "2026-11-17 to 2026-11-26",
      },
      enquiries,
      attributedVehicleIds: attributed,
    });

    expect(res.attributedSales).toBe(1);
    expect(res.convertedEnquiries).toBe(1);
    expect(res.pendingEnquiries).toBe(1);
    expect(res.lostEnquiries).toBe(1);
    expect(res.enquiries).toBe(3);
    expect(res.resolvedEnquiries).toBe(2);
    expect(res.resolvedEnquiryConversionPct).toBe(50);

    // Unattributed sale (sold vehicle with zero converted enquiries)
    const unattributed = computeCampaignFunnel({
      campaign: baseCampaign,
      vehicle: baseVehicle,
      daysActive: 9,
      funnelRecord: {
        campaignId: "cmp-900",
        impressions: 1000,
        clicks: 40,
        reportingPeriod: "2026-11-17 to 2026-11-26",
      },
      enquiries: [],
      attributedVehicleIds: new Set<string>(),
    });
    expect(unattributed.attributedSales).toBe(0);
    expect(unattributed.costPerAttributedSaleEur).toBeNull();
  });
});

describe("calculateCampaignSpendEur with budget changes", () => {
  it("charges each day at the budget in effect that day (a change applies from its day)", () => {
    // Active 10 days from 1 Nov; €150 until 5 Nov, €200 from 5 Nov.
    const spend = calculateCampaignSpendEur(200, 10, "2026-11-01T10:00:00.000Z", [
      { occurredAt: "2026-11-05T09:00:00.000Z", fromEur: 150, toEur: 200 },
    ]);
    expect(spend).toBe(4 * 150 + 6 * 200);
  });

  it("keeps the simple formula without changes, minimum one billable day", () => {
    expect(calculateCampaignSpendEur(100, 0, "2026-11-01T10:00:00.000Z")).toBe(100);
    expect(calculateCampaignSpendEur(null, 5, "2026-11-01T10:00:00.000Z")).toBe(0);
  });
});

describe("upgraded campaigns", () => {
  it("bill no minimum day, so a same-day upgrade isn't charged twice", () => {
    expect(calculateCampaignSpendEur(50, 0, "2026-11-01T10:00:00.000Z", [], false)).toBe(0);
    // Upgraded after 5 days: days 0–4 here, the upgrade day belongs to the successor.
    expect(calculateCampaignSpendEur(50, 5, "2026-11-01T10:00:00.000Z", [], false)).toBe(250);
  });
});
