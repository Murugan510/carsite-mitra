"use client";

import { ArrowUpCircle, Pencil, RotateCw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { formatDailyCost } from "@/lib/format";
import {
  AGEING_RULES,
  getAgeingRule,
  isValidDailyBudget,
  requiresEnteredBudget,
} from "@/lib/rules/ageing";
import type { Campaign } from "@/types/domain";

const inputClassName =
  "h-8 w-28 rounded-lg border border-input bg-background px-2.5 text-sm tabular-nums text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

function parseBudget(raw: string): number | undefined {
  return raw.trim() === "" ? undefined : Number(raw);
}

type UpgradeProps = {
  campaign: Campaign;
  daysInStock: number;
  disabled: boolean;
  onUpgrade: (campaignId: string, dailyBudgetEur?: number) => void;
};

/**
 * Shown on an active campaign whose vehicle has moved into a higher ageing band.
 * Upgrading ends this campaign and starts one for the current band (budget required at 120+).
 */
export function CampaignUpgradePrompt({
  campaign,
  daysInStock,
  disabled,
  onUpgrade,
}: UpgradeProps) {
  const [budgetInput, setBudgetInput] = useState("");
  const from = AGEING_RULES.find((r) => r.action === campaign.type);
  const to = getAgeingRule(daysInStock);
  const needsBudget = requiresEnteredBudget(to);
  const budget = parseBudget(budgetInput);
  const budgetValid = isValidDailyBudget(budget);
  const inputId = `upgrade-budget-${campaign.id}`;

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-primary/30 bg-accent p-3">
      <p className="flex items-start gap-2 text-xs text-accent-foreground">
        <ArrowUpCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          At {daysInStock} days the vehicle is now in the {to.category} day
          band.{" "}
          <span className="font-medium">
            {from?.channel ?? "Current campaign"} (
            {formatDailyCost(campaign.dailyCostEur)}) → {to.channel} (
            {needsBudget
              ? "you set the budget"
              : formatDailyCost(to.dailyCostEur)}
            )
          </span>
          . Upgrading ends this campaign and starts the new one today.
        </span>
      </p>
      <div className="flex flex-wrap items-end gap-2">
        {needsBudget && (
          <div>
            <label
              htmlFor={inputId}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Daily budget (€/day, required)
            </label>
            <input
              id={inputId}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              aria-invalid={budgetInput !== "" && !budgetValid}
              className={inputClassName}
            />
          </div>
        )}
        <Button
          size="sm"
          disabled={disabled || (needsBudget && !budgetValid)}
          title={
            needsBudget && !budgetValid
              ? "Enter a daily budget first"
              : undefined
          }
          onClick={() =>
            onUpgrade(campaign.id, needsBudget ? budget : undefined)
          }
        >
          <ArrowUpCircle className="size-3.5" aria-hidden />
          Upgrade to {to.category === "120+" ? "escalated" : to.channel}
        </Button>
      </div>
    </div>
  );
}

type RetryProps = {
  campaign: Campaign;
  disabled: boolean;
  onRetry: (campaignId: string, dailyBudgetEur: number) => void;
};

/**
 * Retry for a failed activation whose vehicle has since moved into the 120+ band:
 * the retry starts an escalated campaign, so it needs a daily budget like a 120+ activation.
 */
export function CampaignRetryWithBudget({
  campaign,
  disabled,
  onRetry,
}: RetryProps) {
  const [budgetInput, setBudgetInput] = useState("");
  const budget = parseBudget(budgetInput);
  const budgetValid = isValidDailyBudget(budget);
  const inputId = `retry-budget-${campaign.id}`;
  const helpId = `${inputId}-help`;

  return (
    <form
      className="mt-3 space-y-2 rounded-lg border bg-muted/40 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (budgetValid && budget !== undefined) onRetry(campaign.id, budget);
      }}
    >
      <p id={helpId} className="text-xs text-muted-foreground">
        The vehicle is now in the 120+ day band, so the retry starts an
        escalated promotion. The brief states no cost for it: enter the daily
        budget.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label
            htmlFor={inputId}
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Daily budget (€/day, required)
          </label>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={budgetInput}
            onChange={(e) => setBudgetInput(e.target.value)}
            aria-describedby={helpId}
            aria-invalid={budgetInput !== "" && !budgetValid}
            className={inputClassName}
          />
        </div>
        <Button type="submit" size="sm" disabled={disabled || !budgetValid}>
          <RotateCw className="size-3.5" aria-hidden />
          Retry as escalated
        </Button>
      </div>
    </form>
  );
}

type BudgetProps = {
  campaign: Campaign;
  disabled: boolean;
  onChangeBudget: (campaignId: string, dailyBudgetEur: number) => void;
};

/** Inline editor for the daily budget of an active 120+ escalated campaign. */
export function CampaignBudgetEditor({
  campaign,
  disabled,
  onChangeBudget,
}: BudgetProps) {
  const [editing, setEditing] = useState(false);
  const [budgetInput, setBudgetInput] = useState(
    String(campaign.dailyCostEur ?? ""),
  );
  const budget = parseBudget(budgetInput);
  const budgetValid =
    isValidDailyBudget(budget) && budget !== campaign.dailyCostEur;
  const inputId = `edit-budget-${campaign.id}`;

  if (!editing) {
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={disabled}
        onClick={() => {
          setBudgetInput(String(campaign.dailyCostEur ?? ""));
          setEditing(true);
        }}
      >
        <Pencil className="size-3.5" aria-hidden />
        Edit budget
      </Button>
    );
  }

  return (
    <form
      className="mt-3 flex w-full flex-wrap items-end gap-2 rounded-lg border bg-muted/40 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!budgetValid || budget === undefined) return;
        onChangeBudget(campaign.id, budget);
        setEditing(false);
      }}
    >
      <div>
        <label
          htmlFor={inputId}
          className="mb-1 block text-xs font-medium text-muted-foreground"
        >
          New daily budget (€/day)
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          autoFocus
          value={budgetInput}
          onChange={(e) => setBudgetInput(e.target.value)}
          aria-invalid={budgetInput !== "" && !isValidDailyBudget(budget)}
          className={inputClassName}
        />
      </div>
      <Button type="submit" size="sm" disabled={disabled || !budgetValid}>
        Save
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => setEditing(false)}
      >
        Cancel
      </Button>
      <p className="basis-full text-xs text-muted-foreground">
        Applies from today. Spend before today stays at the old budget; the
        change is recorded in the campaign history.
      </p>
    </form>
  );
}
