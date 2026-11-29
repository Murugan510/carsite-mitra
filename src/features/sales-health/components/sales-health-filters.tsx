import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AGEING_RULES, getAgeingCategoryLabel } from "@/lib/rules/ageing";
import type {
  AgeingCategory,
  Dealership,
  OlderModelRiskStatus,
  RecommendationStatus,
  VehicleStatus,
} from "@/types/domain";
import type { SalesHealthQueryParams } from "@/types/sales-health";

type Props = {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  params: SalesHealthQueryParams;
  dealerships: Dealership[];
  hasActiveFilters: boolean;
  onFilterChange: (
    patch: Partial<
      Pick<
        SalesHealthQueryParams,
        "dealershipId" | "ageingCategory" | "olderModel" | "status" | "recommendationStatus"
      >
    >,
  ) => void;
  onClearFilters: () => void;
};

const selectClassName =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function SalesHealthFilters({
  searchInput,
  onSearchInputChange,
  params,
  dealerships,
  hasActiveFilters,
  onFilterChange,
  onClearFilters,
}: Props) {
  const ageingBands = AGEING_RULES.filter((r) => r.action !== "standard_monitoring");

  return (
    <section aria-label="Filter sales health" className="rounded-xl border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        <div className="sm:col-span-2">
          <label
            htmlFor="sales-health-search"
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
              id="sales-health-search"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder="Stock ref, make, model or action…"
              className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="sh-filter-dealership"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Dealership
          </label>
          <select
            id="sh-filter-dealership"
            value={params.dealershipId ?? ""}
            onChange={(e) => onFilterChange({ dealershipId: e.target.value || undefined })}
            className={selectClassName}
          >
            {dealerships.length > 1 && <option value="">All dealerships in scope</option>}
            {dealerships.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="sh-filter-ageing"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Ageing band
          </label>
          <select
            id="sh-filter-ageing"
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
            htmlFor="sh-filter-status"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Vehicle status
          </label>
          <select
            id="sh-filter-status"
            value={params.status ?? ""}
            onChange={(e) =>
              onFilterChange({
                status: (e.target.value || undefined) as Exclude<VehicleStatus, "sold"> | undefined,
              })
            }
            className={selectClassName}
          >
            <option value="">Available &amp; reserved</option>
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="sh-filter-rec"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Recommendation
          </label>
          <select
            id="sh-filter-rec"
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
            <option value="">All states</option>
            <option value="pending">Pending review</option>
            <option value="deferred">Deferred</option>
            <option value="rejected">Rejected</option>
            <option value="activated">Activated</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="sh-filter-older-model"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Older model
          </label>
          <select
            id="sh-filter-older-model"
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
