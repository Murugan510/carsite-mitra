import { describe, expect, it } from "vitest";

import { formatCampaignDuration } from "@/lib/format";

import {
  AGEING_RULES,
  getAgeingRule,
  getCalendarDaysBetween,
  getCampaignDaysActive,
  getDaysInStock,
  isValidDailyBudget,
  requiresAttention,
  requiresEnteredBudget,
} from "./ageing";

describe("getAgeingRule", () => {
  it.each([
    [0, "0-59", null],
    [59, "0-59", null],
    [60, "60-89", 50],
    [89, "60-89", 50],
    [90, "90-119", 100],
    [119, "90-119", 100],
    [120, "120+", null],
    [400, "120+", null],
  ])("%i days → %s (cost %s)", (days, category, cost) => {
    const rule = getAgeingRule(days);
    expect(rule.category).toBe(category);
    expect(rule.dailyCostEur).toBe(cost);
  });

  it("rules are contiguous with no gaps or overlaps", () => {
    for (let i = 1; i < AGEING_RULES.length; i++) {
      expect(AGEING_RULES[i].minDays).toBe((AGEING_RULES[i - 1].maxDays ?? -1) + 1);
    }
    expect(AGEING_RULES.at(-1)?.maxDays).toBeNull();
  });
});

describe("getDaysInStock", () => {
  const now = new Date(2026, 10, 29, 15, 30); // 29 Nov 2026, local time

  it("counts whole calendar days", () => {
    expect(getDaysInStock("2026-11-29", now)).toBe(0);
    expect(getDaysInStock("2026-11-28", now)).toBe(1);
    expect(getDaysInStock("2026-09-30", now)).toBe(60);
  });

  it("is unaffected by time of day", () => {
    expect(getDaysInStock("2026-11-28", new Date(2026, 10, 29, 0, 1))).toBe(1);
    expect(getDaysInStock("2026-11-28", new Date(2026, 10, 29, 23, 59))).toBe(1);
  });

  it("never returns a negative value for future dates", () => {
    expect(getDaysInStock("2026-12-05", now)).toBe(0);
  });
});

describe("requiresAttention", () => {
  it.each([
    ["available", 59, false, "pending", false],
    ["available", 60, false, "pending", true],
    ["available", 60, false, null, true],
    ["reserved", 120, false, "pending", false],
    ["available", 90, true, "activated", false],
    ["sold", 150, false, "pending", false],
    ["available", 95, false, "rejected", false],
    ["available", 95, false, "deferred", false],
  ] as const)(
    "%s, %i days, active campaign %s, recommendation %s → %s",
    (status, daysInStock, hasActiveCampaign, recommendationStatus, expected) => {
      expect(
        requiresAttention({ status, daysInStock, hasActiveCampaign, recommendationStatus }),
      ).toBe(expected);
    },
  );
});

describe("campaign duration and calendar-day calculations", () => {
  const now = new Date(2026, 10, 29, 12, 0, 0);

  it("computes active, cancelled, and stopped campaign durations and returns null for failed/invalid", () => {
    expect(
      getCampaignDaysActive(
        {
          status: "active",
          activatedAt: new Date(2026, 10, 20, 11, 0, 0).toISOString(),
          endedAt: null,
        },
        now,
      ),
    ).toBe(9);

    expect(
      getCampaignDaysActive(
        {
          status: "cancelled",
          activatedAt: new Date(2026, 10, 20, 11, 0, 0).toISOString(),
          endedAt: new Date(2026, 10, 22, 15, 0, 0).toISOString(),
        },
        now,
      ),
    ).toBe(2);

    expect(
      getCampaignDaysActive(
        {
          status: "stopped",
          activatedAt: new Date(2026, 10, 15, 11, 0, 0).toISOString(),
          endedAt: new Date(2026, 10, 24, 16, 0, 0).toISOString(),
        },
        now,
      ),
    ).toBe(9);

    expect(
      getCampaignDaysActive(
        {
          status: "activation_failed",
          activatedAt: null,
          endedAt: null,
        },
        now,
      ),
    ).toBeNull();

    expect(
      getCampaignDaysActive(
        {
          status: "cancelled",
          activatedAt: new Date(2026, 10, 20, 11, 0, 0).toISOString(),
          endedAt: null,
        },
        now,
      ),
    ).toBeNull();

    expect(
      getCampaignDaysActive(
        {
          status: "active",
          activatedAt: "not-a-valid-date",
          endedAt: null,
        },
        now,
      ),
    ).toBeNull();
  });

  it("handles same-day activation/completion and clamps negative durations to 0", () => {
    const morning = new Date(2026, 10, 29, 9, 0, 0).toISOString();
    const evening = new Date(2026, 10, 29, 18, 0, 0).toISOString();
    expect(getCalendarDaysBetween(morning, evening)).toBe(0);
    expect(getCalendarDaysBetween(evening, new Date(2026, 10, 28, 9, 0, 0))).toBe(0);

    expect(formatCampaignDuration(0)).toBe("Less than 1 day");
    expect(formatCampaignDuration(1)).toBe("1 day");
    expect(formatCampaignDuration(9)).toBe("9 days");
    expect(formatCampaignDuration(null)).toBe("N/A");
  });

  it("respects local calendar-day boundaries across midnight", () => {
    const lateNight = new Date(2026, 10, 28, 23, 55, 0).toISOString();
    const earlyNextMorning = new Date(2026, 10, 29, 0, 5, 0).toISOString();
    expect(getCalendarDaysBetween(lateNight, earlyNextMorning)).toBe(1);
  });
});

describe("requiresEnteredBudget / isValidDailyBudget", () => {
  it("needs a budget only for the 120+ band (no stated cost, promoted)", () => {
    expect(requiresEnteredBudget(getAgeingRule(119))).toBe(false);
    expect(requiresEnteredBudget(getAgeingRule(120))).toBe(true);
    expect(requiresEnteredBudget(getAgeingRule(59))).toBe(false);
  });

  it("accepts whole euros of at least 1", () => {
    expect(isValidDailyBudget(1)).toBe(true);
    expect(isValidDailyBudget(150)).toBe(true);
    for (const v of [0, -1, 1.5, Number.NaN, undefined, "150"]) expect(isValidDailyBudget(v)).toBe(false);
  });
});
