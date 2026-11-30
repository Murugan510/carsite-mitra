import { describe, expect, it } from "vitest";

import { DEFAULT_INVENTORY_PARAMS } from "@/features/inventory/utils/search-params";
import { MockApiError } from "@/lib/mock-api";

import { createSeed } from "../seed/create-seed";
import { buildPerformanceOverview } from "./performance";
import {
  decideRecommendationInDb,
  updateCampaignBudgetInDb,
  updateDemoVehicleStatusInDb,
  upgradeCampaignInDb,
} from "./vehicle-detail";
import { queryVehiclesInDb } from "./vehicles";

const now = new Date(2026, 10, 29, 12);

function statusOf(fn: () => unknown): number | undefined {
  try {
    fn();
  } catch (err) {
    if (err instanceof MockApiError) return err.status;
    throw err;
  }
  return undefined;
}

function upgradeRows(db: ReturnType<typeof createSeed>) {
  return queryVehiclesInDb(db, { ...DEFAULT_INVENTORY_PARAMS, view: "ready", limit: 50 }, now).items.filter(
    (i) => i.upgradeTo !== null,
  );
}

describe("upgrade when the vehicle moves into a higher band", () => {
  it("seeds two upgrade-ready campaigns and flags them in the Stock list", () => {
    const rows = upgradeRows(createSeed(now));
    expect(rows.map((r) => r.upgradeTo).sort()).toEqual([
      "enhanced_tiktok_promotion",
      "escalated_intervention",
    ]);
  });

  it("Social media → TikTok: ends the old campaign as upgraded and starts a €100/day one", () => {
    const db = createSeed(now);
    const row = upgradeRows(db).find((r) => r.upgradeTo === "enhanced_tiktok_promotion")!;
    const detail = upgradeCampaignInDb(
      db,
      { campaignId: row.campaignId!, role: "marketing_manager" },
      now,
    );

    const old = db.campaigns.find((c) => c.id === row.campaignId)!;
    expect(old.status).toBe("upgraded");
    expect(detail.campaigns.find((c) => c.status === "active")).toMatchObject({
      type: "enhanced_tiktok_promotion",
      dailyCostEur: 100,
    });
    expect(detail.recommendation).toMatchObject({ status: "activated", channel: "TikTok" });
    expect(
      db.campaignHistory.find((h) => h.campaignId === old.id && h.type === "upgraded")
        ?.replacedByCampaignId,
    ).toBe(detail.recommendation?.campaignId);
    // No longer flagged, and a second upgrade is refused.
    expect(upgradeRows(db).some((r) => r.id === row.id)).toBe(false);
    expect(
      statusOf(() =>
        upgradeCampaignInDb(
          db,
          { campaignId: detail.recommendation!.campaignId!, role: "marketing_manager" },
          now,
        ),
      ),
    ).toBe(409);
  });

  it("TikTok → escalated needs a budget (400 without), then stores it", () => {
    const db = createSeed(now);
    const row = upgradeRows(db).find((r) => r.upgradeTo === "escalated_intervention")!;
    expect(
      statusOf(() =>
        upgradeCampaignInDb(db, { campaignId: row.campaignId!, role: "dealer_admin" }, now),
      ),
    ).toBe(400);
    const detail = upgradeCampaignInDb(
      db,
      { campaignId: row.campaignId!, role: "dealer_admin", dailyBudgetEur: 180 },
      now,
    );
    expect(detail.campaigns.find((c) => c.status === "active")).toMatchObject({
      type: "escalated_intervention",
      dailyCostEur: 180,
    });
  });

  it("is refused for Sales Manager (403) and while reserved (409)", () => {
    const db = createSeed(now);
    const row = upgradeRows(db).find((r) => r.upgradeTo === "enhanced_tiktok_promotion")!;
    expect(
      statusOf(() =>
        upgradeCampaignInDb(db, { campaignId: row.campaignId!, role: "sales_manager" }, now),
      ),
    ).toBe(403);
    updateDemoVehicleStatusInDb(
      db,
      { vehicleId: row.id, status: "reserved", role: "dealer_admin" },
      now,
    );
    expect(
      statusOf(() =>
        upgradeCampaignInDb(db, { campaignId: row.campaignId!, role: "marketing_manager" }, now),
      ),
    ).toBe(409);
  });
});

describe("edit the budget of an active 120+ campaign", () => {
  function activateEscalated(db: ReturnType<typeof createSeed>) {
    // veh-006 is the 120-day boundary vehicle, never promoted in the seed.
    const rec = db.recommendations.find((r) => r.vehicleId === "veh-006")!;
    const detail = decideRecommendationInDb(
      db,
      {
        vehicleId: "veh-006",
        recommendationId: rec.id,
        decision: "activate",
        role: "marketing_manager",
        dailyBudgetEur: 150,
      },
      now,
    );
    return detail.campaigns[0];
  }

  it("changes the budget, records old and new values, and spend uses each day's budget", () => {
    const db = createSeed(now);
    const campaign = activateEscalated(db);
    const detail = updateCampaignBudgetInDb(
      db,
      { campaignId: campaign.id, role: "marketing_manager", dailyBudgetEur: 220 },
      now,
    );
    expect(detail.campaigns[0].dailyCostEur).toBe(220);
    expect(
      db.campaignHistory.find((h) => h.campaignId === campaign.id && h.type === "budget_changed"),
    ).toMatchObject({ fromEur: 150, toEur: 220 });

    const perf = buildPerformanceOverview(db, now, "dealer_admin");
    const escalated = perf.byChannel.find((c) => c.channel === "Escalated multi-channel")!;
    // Activated and changed on the same day: the one billable day is charged at €220.
    expect(escalated.funnel.campaignSpendEur).toBe(220);
  });

  it("rejects brief-priced campaigns (409), invalid (400) or unchanged (409) budgets, and Sales Manager (403)", () => {
    const db = createSeed(now);
    const campaign = activateEscalated(db);
    const tiktok = db.campaigns.find(
      (c) => c.status === "active" && c.type === "enhanced_tiktok_promotion",
    )!;
    const change = (campaignId: string, dailyBudgetEur: number, role = "marketing_manager" as const) =>
      statusOf(() => updateCampaignBudgetInDb(db, { campaignId, role, dailyBudgetEur }, now));

    expect(change(tiktok.id, 300)).toBe(409);
    expect(change(campaign.id, 0)).toBe(400);
    expect(change(campaign.id, 150)).toBe(409);
    expect(
      statusOf(() =>
        updateCampaignBudgetInDb(
          db,
          { campaignId: campaign.id, role: "sales_manager", dailyBudgetEur: 200 },
          now,
        ),
      ),
    ).toBe(403);
  });
});
