"use client";

import { SlidersHorizontal, Search, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { AGEING_RULES, getAgeingCategoryLabel } from "@/lib/rules/ageing";
import { cn } from "@/lib/utils";
import type { AgeingCategory, RecommendationStatus, VehicleStatus } from "@/types/domain";
import type { InventoryFacets, InventoryQueryParams } from "@/types/inventory";

export type InventoryFilterPatch = Partial<
  Pick<
    InventoryQueryParams,
    "dealershipId" | "status" | "ageingCategory" | "recommendationStatus" | "olderModel" | "make"
  >
>;

type Props = {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  params: InventoryQueryParams;
  facets?: InventoryFacets;
  hasActiveFilters: boolean;
  onFilterChange: (patch: InventoryFilterPatch) => void;
  onClearFilters: () => void;
};

const DECISION_OPTIONS: readonly { value: RecommendationStatus; label: string }[] = [
  { value: "pending", label: "Awaiting decision" },
  { value: "activated", label: "Activated" },
  { value: "deferred", label: "Deferred" },
  { value: "rejected", label: "Rejected" },
];

const selectClassName =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function InventoryFilters({
  searchInput,
  onSearchInputChange,
  params,
  facets,
  hasActiveFilters,
  onFilterChange,
  onClearFilters,
}: Props) {
  // Local UI state: on phones the dropdowns collapse behind a toggle so results stay above the fold.
  const [showFilters, setShowFilters] = useState(false);

  return (
    <section
      aria-label="Filter stock"
      className="rounded-xl border bg-card p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-2">
          <label htmlFor="inventory-search" className="mb-1 block text-xs font-medium text-muted-foreground">
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              id="inventory-search"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder="Stock ref, registration, make or model…"
              className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start sm:hidden"
          aria-expanded={showFilters}
          aria-controls="inventory-filter-fields"
          onClick={() => setShowFilters((open) => !open)}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden />
          {showFilters ? "Hide filters" : hasActiveFilters ? "Filters (active)" : "Filters"}
        </Button>

        <div id="inventory-filter-fields" className={cn(showFilters ? "contents" : "hidden", "sm:contents")}>
        <div>
          <label htmlFor="filter-dealership" className="mb-1 block text-xs font-medium text-muted-foreground">
            Dealership
          </label>
          <select
            id="filter-dealership"
            value={params.dealershipId ?? ""}
            onChange={(e) =>
              onFilterChange({ dealershipId: e.target.value || undefined })
            }
            className={selectClassName}
          >
            {(!facets || facets.dealerships.length > 1) && (
              <option value="">All dealerships</option>
            )}
            {facets?.dealerships.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {params.view !== "ready" && (
          <div>
            <label htmlFor="filter-status" className="mb-1 block text-xs font-medium text-muted-foreground">
              Status
            </label>
            <select
              id="filter-status"
              value={params.status ?? ""}
              onChange={(e) =>
                onFilterChange({
                  status: (e.target.value || undefined) as VehicleStatus | undefined,
                })
              }
              className={selectClassName}
            >
              <option value="">In stock (available + reserved)</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              {params.view === "all" && <option value="sold">Sold</option>}
            </select>
          </div>
        )}

        {params.view === "at-risk" && (
          <div>
            <label htmlFor="filter-decision" className="mb-1 block text-xs font-medium text-muted-foreground">
              Decision
            </label>
            <select
              id="filter-decision"
              value={params.recommendationStatus ?? ""}
              onChange={(e) =>
                onFilterChange({
                  recommendationStatus: (e.target.value || undefined) as
                    | RecommendationStatus
                    | undefined,
                })
              }
              className={selectClassName}
            >
              <option value="">All decisions</option>
              {DECISION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="filter-ageing" className="mb-1 block text-xs font-medium text-muted-foreground">
            Ageing band
          </label>
          <select
            id="filter-ageing"
            value={params.ageingCategory ?? ""}
            onChange={(e) =>
              onFilterChange({
                ageingCategory: (e.target.value || undefined) as AgeingCategory | undefined,
              })
            }
            className={selectClassName}
          >
            <option value="">All bands</option>
            {AGEING_RULES.filter((rule) => params.view === "all" || rule.category !== "0-59").map((rule) => (
              <option key={rule.category} value={rule.category}>
                {getAgeingCategoryLabel(rule.category)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-make" className="mb-1 block text-xs font-medium text-muted-foreground">
            Make
          </label>
          <select
            id="filter-make"
            value={params.make ?? ""}
            onChange={(e) => onFilterChange({ make: e.target.value || undefined })}
            className={selectClassName}
          >
            <option value="">All makes</option>
            {facets?.makes.map((make) => (
              <option key={make} value={make}>
                {make}
              </option>
            ))}
          </select>
        </div>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onClearFilters}>
            <X className="size-3.5" aria-hidden />
            Clear filters
          </Button>
        </div>
      )}
    </section>
  );
}
