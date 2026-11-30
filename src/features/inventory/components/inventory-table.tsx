import { ArrowDown, ArrowUp, ArrowUpDown, Ban, Megaphone, RotateCw } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { formatDailyCost, formatDate, formatDays, formatEur } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RecommendationStatus, VehicleStatus } from "@/types/domain";
import type { InventorySortField, SortOrder, StockView, VehicleListItem } from "@/types/inventory";

/** Row actions, only provided in the Ready to promote view for roles that may act. */
export type StockRowActions = {
  canManageCampaigns: boolean;
  isMutating: boolean;
  onActivate: (item: VehicleListItem) => void;
  onRetry: (campaignId: string) => void;
  onCancel: (campaignId: string) => void;
};

type Props = {
  items: VehicleListItem[];
  view: StockView;
  sortBy: InventorySortField;
  sortOrder: SortOrder;
  onSortChange: (field: InventorySortField) => void;
  actions?: StockRowActions;
};

const STATUS_BADGE: Record<
  VehicleStatus,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  available: { label: "Available", variant: "outline" },
  reserved: { label: "Reserved", variant: "secondary" },
  sold: { label: "Sold", variant: "default" },
};

const DECISION_BADGE: Record<
  RecommendationStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  pending: { label: "Awaiting decision", variant: "secondary" },
  activated: { label: "Activated", variant: "default" },
  deferred: { label: "Deferred", variant: "outline" },
  rejected: { label: "Rejected", variant: "destructive" },
};

function SortableHeader({
  label,
  field,
  activeField,
  sortOrder,
  onSortChange,
  align = "left",
}: {
  label: string;
  field: InventorySortField;
  activeField: InventorySortField;
  sortOrder: SortOrder;
  onSortChange: (field: InventorySortField) => void;
  align?: "left" | "right";
}) {
  const isActive = activeField === field;
  const Icon = !isActive ? ArrowUpDown : sortOrder === "asc" ? ArrowUp : ArrowDown;

  return (
    <TableHead
      scope="col"
      aria-sort={isActive ? (sortOrder === "asc" ? "ascending" : "descending") : "none"}
      className={align === "right" ? "text-right" : undefined}
    >
      <button
        type="button"
        onClick={() => onSortChange(field)}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm font-medium text-foreground outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50",
          align === "right" && "ml-auto",
        )}
      >
        {label}
        <Icon className="size-3.5 text-muted-foreground" aria-hidden />
      </button>
    </TableHead>
  );
}

const SORT_OPTIONS: readonly { field: InventorySortField; label: string }[] = [
  { field: "daysInStock", label: "Days in stock" },
  { field: "priceEur", label: "Price" },
  { field: "dateAdded", label: "Date added" },
  { field: "make", label: "Vehicle" },
  { field: "stockReference", label: "Stock ref" },
];

/** Sort control for the card layout (the table uses sortable column headers). */
function CardSortControl({
  sortBy,
  sortOrder,
  onSortChange,
}: Pick<Props, "sortBy" | "sortOrder" | "onSortChange">) {
  return (
    <div className="flex items-center gap-2 xl:hidden">
      <label htmlFor="inventory-card-sort" className="text-xs font-medium text-muted-foreground">
        Sort by
      </label>
      <select
        id="inventory-card-sort"
        value={sortBy}
        onChange={(e) => onSortChange(e.target.value as InventorySortField)}
        className="h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.field} value={o.field}>
            {o.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => onSortChange(sortBy)}
        aria-label={`Sort ${sortOrder === "asc" ? "descending" : "ascending"}`}
        className="inline-flex size-8 items-center justify-center rounded-lg border border-input outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {sortOrder === "asc" ? (
          <ArrowUp className="size-4" aria-hidden />
        ) : (
          <ArrowDown className="size-4" aria-hidden />
        )}
      </button>
    </div>
  );
}

function StatusBadges({ item, view }: { item: VehicleListItem; view: StockView }) {
  const statusMeta = STATUS_BADGE[item.status];
  const decisionMeta =
    view !== "all" && item.recommendationStatus ? DECISION_BADGE[item.recommendationStatus] : null;
  return (
    <>
      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
      {decisionMeta && <Badge variant={decisionMeta.variant}>{decisionMeta.label}</Badge>}
      {item.campaignStatus === "active" && <Badge variant="outline">Campaign active</Badge>}
      {item.campaignStatus === "activation_failed" && (
        <Badge variant="destructive">Activation failed</Badge>
      )}
    </>
  );
}

function NextAction({ item, view }: { item: VehicleListItem; view: StockView }) {
  return (
    <div className="space-y-0.5 text-xs">
      <p className="text-sm text-foreground">{item.recommendedActionLabel}</p>
      <p className={cn("text-muted-foreground tabular-nums", item.dailyCostEur === null && "italic")}>
        {formatDailyCost(item.dailyCostEur, {
          noPromotion: item.recommendedAction === "standard_monitoring",
        })}
      </p>
      {view !== "all" && (
        <p className="pt-1 text-muted-foreground">
          <span className="font-medium text-foreground">{item.flagExplanation.headline}.</span>{" "}
          {item.flagExplanation.detail}
        </p>
      )}
    </div>
  );
}

/**
 * Activate / Retry / Cancel for one vehicle. Mirrors the API rules: Retry replaces Activate
 * while a failed activation is pending; Activate is disabled when the role or state forbids it.
 */
function RowActionButtons({ item, actions }: { item: VehicleListItem; actions: StockRowActions }) {
  if (item.campaignStatus === "activation_failed" && item.campaignId) {
    return actions.canManageCampaigns ? (
      <Button size="sm" variant="outline" disabled={actions.isMutating} onClick={() => actions.onRetry(item.campaignId!)}>
        <RotateCw className="size-3.5" aria-hidden />
        Retry
      </Button>
    ) : null;
  }
  if (item.campaignStatus === "active" && item.campaignId) {
    return actions.canManageCampaigns ? (
      <Button size="sm" variant="outline" disabled={actions.isMutating} onClick={() => actions.onCancel(item.campaignId!)}>
        <Ban className="size-3.5" aria-hidden />
        Cancel
      </Button>
    ) : null;
  }
  return (
    <Button size="sm" disabled={!item.canActivate || actions.isMutating} onClick={() => actions.onActivate(item)}>
      <Megaphone className="size-3.5" aria-hidden />
      Activate
    </Button>
  );
}

function InspectLink({ id }: { id: string }) {
  return (
    <Link
      href={`/inventory/${id}`}
      className="inline-flex items-center rounded-md px-2 py-1 text-xs font-medium text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      Inspect
    </Link>
  );
}

/** Compact card list for widths where the full table would need horizontal scrolling. */
function InventoryCardList({ items, view, actions }: Pick<Props, "items" | "view" | "actions">) {
  return (
    <ul className="divide-y rounded-xl border bg-card xl:hidden" aria-label="Vehicles">
      {items.map((item) => (
        <li key={item.id} className="space-y-2 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                href={`/inventory/${item.id}`}
                className="font-medium text-foreground hover:text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {item.make} {item.model}
              </Link>
              <p className="text-xs text-muted-foreground">
                <span className="font-mono">{item.stockReference}</span> · {item.registration} ·{" "}
                {item.dealershipName}
              </p>
            </div>
            <span className="shrink-0 text-sm font-medium tabular-nums">{formatEur(item.priceEur)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
              <span className={cn("size-2 rounded-full", AGEING_BG_CLASS[item.ageingCategory])} aria-hidden />
              {formatDays(item.daysInStock)}
            </span>
            <span>Added {formatDate(item.dateAdded)}</span>
            <StatusBadges item={item} view={view} />
          </div>
          <NextAction item={item} view={view} />
          {actions && (
            <div className="flex items-center gap-2 pt-1">
              <RowActionButtons item={item} actions={actions} />
              <InspectLink id={item.id} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function InventoryTable({ items, view, sortBy, sortOrder, onSortChange, actions }: Props) {
  const showDateAdded = view === "all";

  return (
    <>
      <CardSortControl sortBy={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
      <InventoryCardList items={items} view={view} actions={actions} />
      <div className="hidden rounded-xl border bg-card xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHeader label="Stock ref" field="stockReference" activeField={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
              <SortableHeader label="Vehicle" field="make" activeField={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
              <TableHead scope="col">Dealership</TableHead>
              <SortableHeader label="Price" field="priceEur" activeField={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} align="right" />
              {showDateAdded && (
                <SortableHeader label="Date added" field="dateAdded" activeField={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
              )}
              <SortableHeader label="Days in stock" field="daysInStock" activeField={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} align="right" />
              <TableHead scope="col">Status</TableHead>
              <TableHead scope="col">{view === "all" ? "Recommended next action" : "Next action · why flagged"}</TableHead>
              <TableHead scope="col" className="text-right">
                {actions ? "Actions" : <span className="sr-only">Actions</span>}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-mono text-xs">
                  <div className="font-medium text-foreground">{item.stockReference}</div>
                  <div className="text-muted-foreground">{item.registration}</div>
                </TableCell>
                <TableCell>
                  <div className="font-medium">
                    {item.make} {item.model}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {item.manufacturingYear ?? "Year unavailable"} · {item.category}
                  </div>
                </TableCell>
                <TableCell>{item.dealershipName}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{formatEur(item.priceEur)}</TableCell>
                {showDateAdded && (
                  <TableCell className="tabular-nums text-muted-foreground">{formatDate(item.dateAdded)}</TableCell>
                )}
                <TableCell className="text-right tabular-nums">
                  <span className="inline-flex items-center gap-2">
                    <span className={cn("size-2 rounded-full", AGEING_BG_CLASS[item.ageingCategory])} aria-hidden />
                    <span className="font-medium">{formatDays(item.daysInStock)}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadges item={item} view={view} />
                  </div>
                </TableCell>
                <TableCell className={cn("whitespace-normal", view !== "all" && "max-w-sm")}>
                  <NextAction item={item} view={view} />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    {actions && <RowActionButtons item={item} actions={actions} />}
                    <InspectLink id={item.id} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
