import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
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
import type { VehicleStatus } from "@/types/domain";
import type { InventorySortField, SortOrder, VehicleListItem } from "@/types/inventory";

type Props = {
  items: VehicleListItem[];
  sortBy: InventorySortField;
  sortOrder: SortOrder;
  onSortChange: (field: InventorySortField) => void;
};

const STATUS_BADGE: Record<
  VehicleStatus,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  available: { label: "Available", variant: "outline" },
  reserved: { label: "Reserved", variant: "secondary" },
  sold: { label: "Sold", variant: "default" },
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
function CardSortControl({ sortBy, sortOrder, onSortChange }: Omit<Props, "items">) {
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

/** Compact card list for widths where the full table would need horizontal scrolling. */
function InventoryCardList({ items }: { items: VehicleListItem[] }) {
  return (
    <ul className="divide-y rounded-xl border bg-card xl:hidden" aria-label="Vehicles">
      {items.map((item) => {
        const statusMeta = STATUS_BADGE[item.status];
        return (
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
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              {item.campaignStatus === "active" && <Badge variant="outline">Campaign active</Badge>}
              {item.campaignStatus === "activation_failed" && (
                <Badge variant="destructive">Activation failed</Badge>
              )}
            </div>
            <p className="text-xs">
              <span className="text-foreground">{item.recommendedActionLabel}</span>
              <span className="text-muted-foreground">
                {" · "}
                {formatDailyCost(item.dailyCostEur, {
                  noPromotion: item.recommendedAction === "standard_monitoring",
                })}
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function InventoryTable({ items, sortBy, sortOrder, onSortChange }: Props) {
  return (
    <>
    <CardSortControl sortBy={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
    <InventoryCardList items={items} />
    <div className="hidden rounded-xl border bg-card xl:block">
      <Table>
        <TableHeader>
          <TableRow>
            <SortableHeader
              label="Stock ref"
              field="stockReference"
              activeField={sortBy}
              sortOrder={sortOrder}
              onSortChange={onSortChange}
            />
            <SortableHeader
              label="Vehicle"
              field="make"
              activeField={sortBy}
              sortOrder={sortOrder}
              onSortChange={onSortChange}
            />
            <TableHead scope="col">Dealership</TableHead>
            <SortableHeader
              label="Price"
              field="priceEur"
              activeField={sortBy}
              sortOrder={sortOrder}
              onSortChange={onSortChange}
              align="right"
            />
            <SortableHeader
              label="Date added"
              field="dateAdded"
              activeField={sortBy}
              sortOrder={sortOrder}
              onSortChange={onSortChange}
            />
            <SortableHeader
              label="Days in stock"
              field="daysInStock"
              activeField={sortBy}
              sortOrder={sortOrder}
              onSortChange={onSortChange}
              align="right"
            />
            <TableHead scope="col">Status</TableHead>
            <TableHead scope="col">Recommended next action</TableHead>
            <TableHead scope="col" className="text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const statusMeta = STATUS_BADGE[item.status];
            return (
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
                <TableCell className="text-right font-medium tabular-nums">
                  {formatEur(item.priceEur)}
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {formatDate(item.dateAdded)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={cn("size-2 rounded-full", AGEING_BG_CLASS[item.ageingCategory])}
                      aria-hidden
                    />
                    <span className="font-medium">{formatDays(item.daysInStock)}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    {item.campaignStatus === "active" && (
                      <Badge variant="outline">Campaign active</Badge>
                    )}
                    {item.campaignStatus === "activation_failed" && (
                      <Badge variant="destructive">Activation failed</Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <div className="text-sm">{item.recommendedActionLabel}</div>
                  <div
                    className={cn(
                      "text-xs tabular-nums",
                      item.dailyCostEur === null
                        ? "text-muted-foreground italic"
                        : "text-muted-foreground",
                    )}
                  >
                    {formatDailyCost(item.dailyCostEur, {
                      noPromotion: item.recommendedAction === "standard_monitoring",
                    })}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <Link
                    href={`/inventory/${item.id}`}
                    className="inline-flex items-center rounded-md px-2 py-1 text-xs font-medium text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    Inspect
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
    </>
  );
}
