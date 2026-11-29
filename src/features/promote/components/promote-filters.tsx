import { ArrowUpDown, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AGEING_RULES, getAgeingCategoryLabel } from "@/lib/rules/ageing";
import type {
  AgeingCategory,
  Dealership,
  OlderModelRiskStatus,
  RecommendationStatus,
} from "@/types/domain";
import type { SortOrder } from "@/types/inventory";
import type { PromoteQueryParams, PromoteSortField } from "@/types/promote";

type Props = {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  params: PromoteQueryParams;
  dealerships: Dealership[];
  channels: string[];
  hasActiveFilters: boolean;
  onFilterChange: (
    patch: Partial<
      Pick<
        PromoteQueryParams,
        | "dealershipId"
        | "ageingCategory"
        | "channel"
        | "recommendationStatus"
        | "olderModel"
        | "sortBy"
        | "sortOrder"
      >
    >,
  ) => void;
  onClearFilters: () => void;
};

const selectClassName =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function PromoteFilters({
  searchInput,
  onSearchInputChange,
  params,
  dealerships,
  channels,
  hasActiveFilters,
  onFilterChange,
  onClearFilters,
}: Props) {
  const ageingBands = AGEING_RULES.filter((r) => r.action !== "standard_monitoring");

  return (
    <section aria-label="Filter vehicles to promote" className="rounded-xl border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <div className="sm:col-span-2">
          <label
            htmlFor="promote-search"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              id="promote-search"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder="Stock ref, reg, make, model or channel…"
              className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="promote-filter-dealership"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Dealership
          </label>
          <select
            id="promote-filter-dealership"
            value={params.dealershipId ?? ""}
            onChange={(e) => onFilterChange({ dealershipId: e.target.value || undefined })}
            className={selectClassName}
          >
            {dealerships.length > 1 && <option value="">All dealerships</option>}
            {dealerships.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="promote-filter-ageing"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Ageing band
          </label>
          <select
            id="promote-filter-ageing"
            value={params.ageingCategory ?? ""}
            onChange={(e) =>
              onFilterChange({
                ageingCategory: (e.target.value || undefined) as AgeingCategory | undefined,
              })
            }
            className={selectClassName}
          >
            <option value="">All 60+ bands</option>
            {ageingBands.map((rule) => (
              <option key={rule.category} value={rule.category}>
                {getAgeingCategoryLabel(rule.category)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="promote-filter-channel"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Channel
          </label>
          <select
            id="promote-filter-channel"
            value={params.channel ?? ""}
            onChange={(e) => onFilterChange({ channel: e.target.value || undefined })}
            className={selectClassName}
          >
            <option value="">All channels</option>
            {channels.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="promote-filter-rec"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Promotion status
          </label>
          <select
            id="promote-filter-rec"
            value={params.recommendationStatus ?? ""}
            onChange={(e) =>
              onFilterChange({
                recommendationStatus: (e.target.value || undefined) as
                  | Extract<RecommendationStatus, "pending" | "activated">
                  | undefined,
              })
            }
            className={selectClassName}
          >
            <option value="">Ready &amp; active</option>
            <option value="pending">Ready to promote</option>
            <option value="activated">Active promotion</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="promote-filter-older"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Older model
          </label>
          <select
            id="promote-filter-older"
            value={params.olderModel ?? ""}
            onChange={(e) =>
              onFilterChange({
                olderModel: (e.target.value || undefined) as OlderModelRiskStatus | undefined,
              })
            }
            className={selectClassName}
          >
            <option value="">All</option>
            <option value="older_model">Older Model</option>
            <option value="not_older">Not Older Model</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="promote-sort-by"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Sort by
          </label>
          <div className="flex gap-1.5">
            <select
              id="promote-sort-by"
              value={params.sortBy}
              onChange={(e) => onFilterChange({ sortBy: e.target.value as PromoteSortField })}
              className={selectClassName}
            >
              <option value="daysInStock">Days in stock</option>
              <option value="dailyCostEur">Daily cost</option>
              <option value="make">Vehicle</option>
              <option value="stockReference">Stock ref</option>
            </select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Sort direction: ${params.sortOrder === "asc" ? "ascending" : "descending"}`}
              onClick={() =>
                onFilterChange({
                  sortOrder: (params.sortOrder === "asc" ? "desc" : "asc") as SortOrder,
                })
              }
            >
              <ArrowUpDown className="size-4" aria-hidden />
            </Button>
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
