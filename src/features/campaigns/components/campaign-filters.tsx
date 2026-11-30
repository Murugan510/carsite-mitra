import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CampaignFacets, CampaignQueryParams } from "@/types/campaigns";
import type { CampaignStatus } from "@/types/domain";

type Props = {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  params: CampaignQueryParams;
  facets?: CampaignFacets;
  hasActiveFilters: boolean;
  onFilterChange: (
    patch: Partial<Pick<CampaignQueryParams, "dealershipId" | "status" | "channel">>,
  ) => void;
  onClearFilters: () => void;
};

const selectClassName =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function CampaignFilters({
  searchInput,
  onSearchInputChange,
  params,
  facets,
  hasActiveFilters,
  onFilterChange,
  onClearFilters,
}: Props) {
  return (
    <section aria-label="Filter campaigns" className="rounded-xl border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2">
          <label
            htmlFor="campaign-search"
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
              id="campaign-search"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder="Stock ref, vehicle, campaign ID or action…"
              className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="campaign-filter-dealership"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Dealership
          </label>
          <select
            id="campaign-filter-dealership"
            value={params.dealershipId ?? ""}
            onChange={(e) => onFilterChange({ dealershipId: e.target.value || undefined })}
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

        <div>
          <label
            htmlFor="campaign-filter-status"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Status
          </label>
          <select
            id="campaign-filter-status"
            value={params.status ?? ""}
            onChange={(e) =>
              onFilterChange({
                status: (e.target.value || undefined) as CampaignStatus | undefined,
              })
            }
            className={selectClassName}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="activation_failed">Activation failed</option>
            <option value="cancelled">Cancelled</option>
            <option value="stopped">Stopped (sold)</option>
            <option value="upgraded">Upgraded</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="campaign-filter-channel"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Channel
          </label>
          <select
            id="campaign-filter-channel"
            value={params.channel ?? ""}
            onChange={(e) => onFilterChange({ channel: e.target.value || undefined })}
            className={selectClassName}
          >
            <option value="">All channels</option>
            {facets?.channels.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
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
