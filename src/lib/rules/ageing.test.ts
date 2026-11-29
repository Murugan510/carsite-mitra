import { describe, expect, it } from "vitest";

import {
  AGEING_RULES,
  getAgeingRule,
  getDaysInStock,
  requiresAttention,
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
    ["available", 59, false, false],
    ["available", 60, false, true],
    ["reserved", 120, false, true],
    ["available", 90, true, false],
    ["sold", 150, false, false],
  ] as const)("%s, %i days, active campaign %s → %s", (status, daysInStock, hasActiveCampaign, expected) => {
    expect(requiresAttention({ status, daysInStock, hasActiveCampaign })).toBe(expected);
  });
});
