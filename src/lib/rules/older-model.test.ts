import { describe, expect, it } from "vitest";

import { assessOlderModelRisk, OLDER_MODEL_AGE_THRESHOLD_YEARS } from "./older-model";

describe("assessOlderModelRisk", () => {
  const now = new Date(2026, 10, 30, 12, 0, 0);

  it("classifies vehicles 5 years or older as older_model", () => {
    const exact5 = assessOlderModelRisk(2021, now);
    expect(exact5.status).toBe("older_model");
    expect(exact5.isOlderModel).toBe(true);
    expect(exact5.vehicleAgeYears).toBe(OLDER_MODEL_AGE_THRESHOLD_YEARS);
    expect(exact5.label).toBe("Older Model");

    const older8 = assessOlderModelRisk(2018, now);
    expect(older8.status).toBe("older_model");
    expect(older8.vehicleAgeYears).toBe(8);
    expect(older8.explanation).toContain("Manufactured in 2018.");
    expect(older8.explanation).toContain("8 years old");
  });

  it("classifies vehicles under 5 years or equal to current year as not_older", () => {
    const age4 = assessOlderModelRisk(2022, now);
    expect(age4.status).toBe("not_older");
    expect(age4.isOlderModel).toBe(false);
    expect(age4.vehicleAgeYears).toBe(4);

    const currentYear = assessOlderModelRisk(2026, now);
    expect(currentYear.status).toBe("not_older");
    expect(currentYear.isOlderModel).toBe(false);
    expect(currentYear.vehicleAgeYears).toBe(0);
  });

  it("classifies missing, invalid, or future manufacturing years as unknown without flagging", () => {
    for (const bad of [null, undefined, Number.NaN, 2020.5, 1899, 2027]) {
      const res = assessOlderModelRisk(bad, now);
      expect(res.status).toBe("unknown");
      expect(res.isOlderModel).toBe(false);
      expect(res.manufacturingYear).toBeNull();
      expect(res.vehicleAgeYears).toBeNull();
      expect(res.explanation).toBe("Manufacturing year unavailable");
    }
  });
});
