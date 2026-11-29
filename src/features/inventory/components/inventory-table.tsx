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

export function InventoryTable({ items, sortBy, sortOrder, onSortChange }: Props) {
  return (
    <div className="rounded-xl border bg-card">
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
            <TableHead scope="col" className="hidden lg:table-cell">Mfg year</TableHead>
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
                  <div className="flex flex-wrap items-center gap-1.5 font-medium">
                    <span>
                      {item.make} {item.model}
                    </span>
                    {item.olderModelStatus === "older_model" && (
                      <Badge
                        variant="outline"
                        className="border-warning/40 bg-warning/10 text-warning-foreground"
                      >
                        Older Model
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {item.manufacturingYear ?? "Year unavailable"} · {item.category}
                  </div>
                </TableCell>
                <TableCell className="hidden tabular-nums text-muted-foreground lg:table-cell">
                  {item.manufacturingYear ?? "Unavailable"}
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
                    {formatDailyCost(item.dailyCostEur)}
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
  );
}
