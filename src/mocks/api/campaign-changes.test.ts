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

describe("edit the daily budget of an active campaign", () => {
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
    const escalated = perf.byChannel.find((c) => c.channel === "Social media + TikTok")!;
    // Activated and changed on the same day: the one billable day is charged at €220.
    expect(escalated.funnel.campaignSpendEur).toBe(220);
  });

  it("allows any tier; rejects invalid (400) or unchanged (409) budgets and Sales Manager (403)", () => {
    const db = createSeed(now);
    const campaign = activateEscalated(db);
    const tiktok = db.campaigns.find(
      (c) => c.status === "active" && c.type === "enhanced_tiktok_promotion",
    )!;
    const change = (campaignId: string, dailyBudgetEur: number, role = "marketing_manager" as const) =>
      statusOf(() => updateCampaignBudgetInDb(db, { campaignId, role, dailyBudgetEur }, now));

    // Brief rates are defaults, not fixed: a TikTok campaign's budget can change too.
    expect(change(tiktok.id, 130)).toBeUndefined();
    expect(db.campaigns.find((c) => c.id === tiktok.id)?.dailyCostEur).toBe(130);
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

describe("urgent tier choice (above the age-band recommendation)", () => {
  function pendingIn(db: ReturnType<typeof createSeed>, min: number, max: number) {
    return queryVehiclesInDb(
      db,
      { ...DEFAULT_INVENTORY_PARAMS, view: "ready", limit: 50 },
      now,
    ).items.find(
      (i) =>
        i.campaignStatus === null &&
        i.recommendationStatus === "pending" &&
        i.daysInStock >= min &&
        i.daysInStock <= max,
    )!;
  }

  it("activates TikTok for a 60–89 day vehicle only with a reason, keeping the recommendation", () => {
    const db = createSeed(now);
    const row = pendingIn(db, 60, 89);
    const base = {
      vehicleId: row.id,
      recommendationId: row.recommendationId!,
      decision: "activate" as const,
      role: "marketing_manager" as const,
      campaignType: "enhanced_tiktok_promotion" as const,
    };
    expect(statusOf(() => decideRecommendationInDb(db, base, now))).toBe(400);
    const detail = decideRecommendationInDb(
      db,
      { ...base, urgentReason: "Dealer needs it gone before month end" },
      now,
    );
    expect(detail.campaigns[0]).toMatchObject({
      type: "enhanced_tiktok_promotion",
      dailyCostEur: 100,
      urgentReason: "Dealer needs it gone before month end",
    });
    expect(detail.recommendation).toMatchObject({ status: "activated", channel: "Social media" });
  });

  it("runs the escalated bundle early with a budget and an optional extra intervention", () => {
    const db = createSeed(now);
    const row = pendingIn(db, 60, 89);
    const detail = decideRecommendationInDb(
      db,
      {
        vehicleId: row.id,
        recommendationId: row.recommendationId!,
        decision: "activate",
        role: "dealer_admin",
        campaignType: "escalated_intervention",
        urgentReason: "Model replaced next month",
        dailyBudgetEur: 140,
        interventionNote: "Price review",
      },
      now,
    );
    expect(detail.campaigns[0]).toMatchObject({
      type: "escalated_intervention",
      dailyCostEur: 140,
      interventionNote: "Price review",
    });
  });

  it("upgrades at any time to a higher tier (reason needed above the band), never down", () => {
    const db = createSeed(now);
    const row = pendingIn(db, 60, 89);
    const activated = decideRecommendationInDb(
      db,
      {
        vehicleId: row.id,
        recommendationId: row.recommendationId!,
        decision: "activate",
        role: "marketing_manager",
      },
      now,
    );
    const social = activated.campaigns[0];
    expect(social.type).toBe("social_media_promotion");
    // Same band, no target: nothing to upgrade to.
    expect(
      statusOf(() => upgradeCampaignInDb(db, { campaignId: social.id, role: "marketing_manager" }, now)),
    ).toBe(409);
    const up = (extra: object) =>
      upgradeCampaignInDb(
        db,
        { campaignId: social.id, role: "marketing_manager", targetType: "enhanced_tiktok_promotion", ...extra },
        now,
      );
    expect(statusOf(() => up({}))).toBe(400);
    const detail = up({ urgentReason: "Strong TikTok audience for this model", dailyBudgetEur: 120 });
    const tiktok = detail.campaigns.find((c) => c.status === "active")!;
    expect(tiktok).toMatchObject({ type: "enhanced_tiktok_promotion", dailyCostEur: 120 });
    expect(db.campaigns.find((c) => c.id === social.id)?.status).toBe("upgraded");
    // Down (or sideways) is refused.
    expect(
      statusOf(() =>
        upgradeCampaignInDb(
          db,
          { campaignId: tiktok.id, role: "marketing_manager", targetType: "social_media_promotion" },
          now,
        ),
      ),
    ).toBe(409);
  });
});

describe("upgrade idempotency", () => {
  it("returns the original result for a replayed key instead of 409", () => {
    const db = createSeed(now);
    const row = upgradeRows(db).find((r) => r.upgradeTo === "enhanced_tiktok_promotion")!;
    const input = {
      campaignId: row.campaignId!,
      role: "marketing_manager" as const,
      idempotencyKey: "upgrade-key-1",
    };
    const first = upgradeCampaignInDb(db, input, now);
    const replay = upgradeCampaignInDb(db, input, now);
    expect(replay.campaigns.map((c) => c.id)).toEqual(first.campaigns.map((c) => c.id));
    expect(db.campaigns.filter((c) => c.vehicleId === row.id && c.status === "active")).toHaveLength(1);
    // A replay still enforces permissions.
    expect(statusOf(() => upgradeCampaignInDb(db, { ...input, role: "sales_manager" }, now))).toBe(403);
  });
});

describe("Stock row retry uses the API's block rule", () => {
  it("exposes retryBlockedReason for a failed activation once the vehicle is reserved", () => {
    const db = createSeed(now);
    const failed = db.campaigns.find((c) => c.status === "activation_failed")!;
    const vehicle = db.vehicles.find((v) => v.id === failed.vehicleId)!;
    const row = () =>
      queryVehiclesInDb(
        db,
        { ...DEFAULT_INVENTORY_PARAMS, view: "at-risk", search: vehicle.stockReference },
        now,
      ).items.find((i) => i.campaignId === failed.id)!;

    expect(row().retryBlockedReason).toBeNull();
    updateDemoVehicleStatusInDb(
      db,
      { vehicleId: vehicle.id, status: "reserved", role: "dealer_admin" },
      now,
    );
    expect(row().retryBlockedReason).toMatch(/reserved/i);
  });
});

