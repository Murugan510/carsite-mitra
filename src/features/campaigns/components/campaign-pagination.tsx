import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";
import type { CampaignPageSize } from "@/types/campaigns";

import { CAMPAIGN_PAGE_SIZES } from "../utils/search-params";

type Props = {
  page: number;
  pageSize: CampaignPageSize;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (limit: CampaignPageSize) => void;
};

export function CampaignPagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground tabular-nums">
        Showing <span className="font-medium text-foreground">{formatNumber(start)}</span>–
        <span className="font-medium text-foreground">{formatNumber(end)}</span> of{" "}
        <span className="font-medium text-foreground">{formatNumber(total)}</span> campaigns
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="campaign-page-size" className="text-xs text-muted-foreground">
            Rows per page
          </label>
          <select
            id="campaign-page-size"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value) as CampaignPageSize)}
            className="h-8 rounded-lg border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {CAMPAIGN_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
          >
            <ChevronLeft className="size-4" aria-hidden />
            Previous
          </Button>
          <span className="px-2 text-xs text-muted-foreground tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
          >
            Next
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}
