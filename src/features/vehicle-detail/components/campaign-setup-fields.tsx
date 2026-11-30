"use client";

import { useState } from "react";

import { formatEur } from "@/lib/format";
import { isValidDailyBudget } from "@/lib/rules/ageing";
import {
  getBriefDailyRate,
  getTierRule,
  isAboveRecommendation,
  isValidUrgentReason,
  URGENT_REASON_MIN_LENGTH,
} from "@/lib/rules/campaign-tiers";
import { cn } from "@/lib/utils";
import type { CampaignType } from "@/types/domain";

/** What a new campaign (activation or upgrade) is set up with. */
export type CampaignSetupPayload = {
  campaignType: CampaignType;
  dailyBudgetEur?: number;
  urgentReason?: string;
  interventionNote?: string;
};

export type CampaignSetup = {
  options: readonly CampaignType[];
  recommended: CampaignType;
  type: CampaignType;
  setType: (type: CampaignType) => void;
  budgetInput: string;
  setBudgetInput: (value: string) => void;
  reason: string;
  setReason: (value: string) => void;
  interventionNote: string;
  setInterventionNote: (value: string) => void;
  aboveRecommendation: boolean;
  budgetValid: boolean;
  reasonValid: boolean;
  valid: boolean;
  /** Why the form can't be submitted yet, for the button tooltip. */
  blocker: string | null;
  payload: CampaignSetupPayload;
};

function budgetText(type: CampaignType): string {
  const rate = getBriefDailyRate(type);
  return rate === null ? "" : String(rate);
}

/**
 * Form state for choosing a campaign tier and budget. The tier defaults to the age band's
 * recommendation; the budget to the brief rate for the chosen tier (empty for escalated).
 */
export function useCampaignSetup(
  options: readonly CampaignType[],
  recommended: CampaignType,
): CampaignSetup {
  const initial = options.includes(recommended) ? recommended : (options[0] ?? recommended);
  const [type, setTypeState] = useState<CampaignType>(initial);
  const [budgetInput, setBudgetInput] = useState(() => budgetText(initial));
  const [reason, setReason] = useState("");
  const [interventionNote, setInterventionNote] = useState("");

  const setType = (next: CampaignType) => {
    setTypeState(next);
    setBudgetInput(budgetText(next));
  };

  const budget = budgetInput.trim() === "" ? undefined : Number(budgetInput);
  const budgetValid = isValidDailyBudget(budget);
  const aboveRecommendation = isAboveRecommendation(type, recommended);
  const reasonValid = !aboveRecommendation || isValidUrgentReason(reason);
  const blocker = !budgetValid
    ? "Enter a daily budget (whole euros, at least €1)"
    : !reasonValid
      ? "Give a reason for choosing a tier above the recommendation"
      : null;

  return {
    options,
    recommended,
    type,
    setType,
    budgetInput,
    setBudgetInput,
    reason,
    setReason,
    interventionNote,
    setInterventionNote,
    aboveRecommendation,
    budgetValid,
    reasonValid,
    valid: blocker === null,
    blocker,
    payload: {
      campaignType: type,
      dailyBudgetEur: budget,
      urgentReason: aboveRecommendation ? reason.trim() : undefined,
      interventionNote:
        type === "escalated_intervention" ? interventionNote.trim() || undefined : undefined,
    },
  };
}

const fieldClass =
  "rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

type Props = {
  setup: CampaignSetup;
  /** Unique prefix for input ids (several forms can be on one page). */
  idPrefix: string;
  legend?: string;
};

/** Tier choice, daily budget, urgent reason and (escalated) extra intervention. */
export function CampaignSetupFields({ setup, idPrefix, legend = "Campaign" }: Props) {
  const rule = getTierRule(setup.type);
  const briefRate = rule.dailyCostEur;
  const budgetId = `${idPrefix}-budget`;
  const reasonId = `${idPrefix}-reason`;
  const noteId = `${idPrefix}-intervention`;
  const recommendedChannel = getTierRule(setup.recommended).channel;
  const budget = Number(setup.budgetInput);
  const isCustom = briefRate !== null && setup.budgetValid && budget !== briefRate;

  return (
    <div className="space-y-3">
      {setup.options.length > 1 && (
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-muted-foreground">{legend}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {setup.options.map((option) => {
              const optionRule = getTierRule(option);
              const selected = option === setup.type;
              return (
                <label
                  key={option}
                  className={cn(
                    "flex cursor-pointer flex-col gap-0.5 rounded-lg border bg-background p-2.5 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    selected
                      ? "border-foreground bg-muted shadow-[inset_0_0_0_1px_var(--foreground)]"
                      : "hover:bg-muted/50",
                  )}
                >
                  <input
                    type="radio"
                    name={`${idPrefix}-tier`}
                    value={option}
                    checked={selected}
                    onChange={() => setup.setType(option)}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between gap-2 font-medium">
                    {optionRule.channel}
                    {option === setup.recommended ? (
                      <span className="rounded-full bg-foreground px-1.5 text-[10px] font-semibold text-background">
                        Recommended
                      </span>
                    ) : (
                      <span className="rounded-full border px-1.5 text-[10px] text-muted-foreground">
                        Urgent
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {optionRule.dailyCostEur === null
                      ? "You set the budget"
                      : `${formatEur(optionRule.dailyCostEur)}/day brief rate`}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor={budgetId} className="mb-1 block text-xs font-medium text-muted-foreground">
          Daily budget (€/day{briefRate === null ? ", required" : ""})
        </label>
        <div className="flex items-center gap-2">
          <input
            id={budgetId}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={setup.budgetInput}
            onChange={(e) => setup.setBudgetInput(e.target.value)}
            aria-describedby={`${budgetId}-help`}
            aria-invalid={setup.budgetInput !== "" && !setup.budgetValid}
            className={cn(fieldClass, "h-9 w-32 tabular-nums")}
          />
          <span className="text-sm text-muted-foreground">/day</span>
          {isCustom && (
            <button
              type="button"
              onClick={() => setup.setBudgetInput(String(briefRate))}
              className="text-xs font-medium underline underline-offset-2 hover:text-foreground"
            >
              Reset to {formatEur(briefRate)}
            </button>
          )}
        </div>
        <p id={`${budgetId}-help`} className="mt-1 text-xs text-muted-foreground">
          {briefRate === null
            ? "The brief states no cost for the escalated promotion, so you set it. Whole euros, at least €1."
            : isCustom
              ? `Custom budget. The brief's illustrative rate is ${formatEur(briefRate)}/day.`
              : `The brief's illustrative rate. You can change it (whole euros, at least €1).`}
        </p>
      </div>

      {setup.aboveRecommendation && (
        <div>
          <label htmlFor={reasonId} className="mb-1 block text-xs font-medium text-muted-foreground">
            Why is this urgent? (required)
          </label>
          <textarea
            id={reasonId}
            rows={2}
            value={setup.reason}
            onChange={(e) => setup.setReason(e.target.value)}
            aria-describedby={`${reasonId}-help`}
            aria-invalid={setup.reason !== "" && !setup.reasonValid}
            placeholder="e.g. Model is replaced next month"
            className={cn(fieldClass, "w-full py-2")}
          />
          <p id={`${reasonId}-help`} className="mt-1 text-xs text-muted-foreground">
            The vehicle&apos;s age recommends {recommendedChannel}. Choosing a higher tier is saved
            with this reason in the campaign history (at least {URGENT_REASON_MIN_LENGTH}{" "}
            characters).
          </p>
        </div>
      )}

      {setup.type === "escalated_intervention" && (
        <div>
          <label htmlFor={noteId} className="mb-1 block text-xs font-medium text-muted-foreground">
            Extra intervention (optional)
          </label>
          <input
            id={noteId}
            type="text"
            value={setup.interventionNote}
            onChange={(e) => setup.setInterventionNote(e.target.value)}
            placeholder="e.g. price review, dealer-network push"
            aria-describedby={`${noteId}-help`}
            className={cn(fieldClass, "h-9 w-full")}
          />
          <p id={`${noteId}-help`} className="mt-1 text-xs text-muted-foreground">
            The escalated promotion runs Social media and TikTok together. Describe anything else
            you&apos;re adding; it&apos;s saved on the campaign.
          </p>
        </div>
      )}
    </div>
  );
}
