import type { OlderModelRiskStatus } from "@/types/domain";

/**
 * Central demo assumption for Older Model Risk Signal (in calendar years).
 * Separate from the 120-Day Vehicle Sales Accelerator stock-ageing rules.
 */
export const OLDER_MODEL_AGE_THRESHOLD_YEARS = 5;

const MIN_VALID_MANUFACTURING_YEAR = 1900;

export type OlderModelAssessment = {
  status: OlderModelRiskStatus;
  manufacturingYear: number | null;
  vehicleAgeYears: number | null;
  isOlderModel: boolean;
  thresholdYears: number;
  label: string;
  explanation: string;
};

/**
 * Pure calculation of vehicle age and Older Model risk classification
 * based on `currentCalendarYear - manufacturingYear`.
 */
export function assessOlderModelRisk(
  manufacturingYear: number | null | undefined,
  now: Date = new Date(),
  thresholdYears: number = OLDER_MODEL_AGE_THRESHOLD_YEARS,
): OlderModelAssessment {
  const currentYear = now.getFullYear();

  if (
    typeof manufacturingYear !== "number" ||
    !Number.isInteger(manufacturingYear) ||
    manufacturingYear < MIN_VALID_MANUFACTURING_YEAR ||
    manufacturingYear > currentYear
  ) {
    return {
      status: "unknown",
      manufacturingYear: null,
      vehicleAgeYears: null,
      isOlderModel: false,
      thresholdYears,
      label: "Unknown",
      explanation: "Manufacturing year unavailable",
    };
  }

  const vehicleAgeYears = currentYear - manufacturingYear;
  if (vehicleAgeYears >= thresholdYears) {
    return {
      status: "older_model",
      manufacturingYear,
      vehicleAgeYears,
      isOlderModel: true,
      thresholdYears,
      label: "Older Model",
      explanation: `Manufactured in ${manufacturingYear}. This vehicle is ${vehicleAgeYears} ${vehicleAgeYears === 1 ? "year" : "years"} old and meets the configured older-model threshold. Consider reviewing its pricing and market competitiveness.`,
    };
  }

  return {
    status: "not_older",
    manufacturingYear,
    vehicleAgeYears,
    isOlderModel: false,
    thresholdYears,
    label: "Within threshold",
    explanation: `Manufactured in ${manufacturingYear} (${vehicleAgeYears} ${vehicleAgeYears === 1 ? "year" : "years"} old), below the ${thresholdYears}-year older-model threshold.`,
  };
}
