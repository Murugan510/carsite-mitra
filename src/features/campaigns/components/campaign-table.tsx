import { ArrowDown, ArrowUp, ArrowUpDown, Ban, RotateCw } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCampaignDailyCost, formatDate, formatDays } from "@/lib/format";
import {
  canRetryOrCancelCampaign,
  getRoleLabel,
} from "@/lib/rules/permissions";
import { cn } from "@/lib/utils";
import type { CampaignListItem, CampaignSortField } from "@/types/campaigns";
import type { UserRole } from "@/types/domain";
import type { SortOrder } from "@/types/inventory";

import { CampaignStatusBadge } from "./campaign-status-badge";

type Props = {
  items: CampaignListItem[];
  selectedCampaignId: string | null;
  sortBy: CampaignSortField;
  sortOrder: SortOrder;
  role: UserRole;
  isMutating: boolean;
  onSortChange: (field: CampaignSortField) => void;
  onSelectCampaign: (campaignId: string) => void;
  onRetry: (campaignId: string) => void;
  onCancel: (campaignId: string) => void;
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
  field: CampaignSortField;
  activeField: CampaignSortField;
  sortOrder: SortOrder;
  onSortChange: (field: CampaignSortField) => void;
  align?: "left" | "right";
}) {
  const isActive = activeField === field;
  const Icon = !isActive
    ? ArrowUpDown
    : sortOrder === "asc"
      ? ArrowUp
      : ArrowDown;

  return (
    <TableHead
      scope="col"
      aria-sort={
        isActive ? (sortOrder === "asc" ? "ascending" : "descending") : "none"
      }
      className={align === "right" ? "text-right" : undefined}
    >
      <button
        type="button"
        onClick={() => onSortChange(field)}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm uppercase outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
          isActive && "text-foreground",
          align === "right" && "flex-row-reverse",
        )}
      >
        {label}
        <Icon
          className={cn("size-3.5", isActive ? "text-primary" : "opacity-60")}
          aria-hidden
        />
      </button>
    </TableHead>
  );
}

export function CampaignTable({
  items,
  selectedCampaignId,
  sortBy,
  sortOrder,
  role,
  isMutating,
  onSortChange,
  onSelectCampaign,
  onRetry,
  onCancel,
}: Props) {
  const canManage = canRetryOrCancelCampaign(role);

  const rowActions = (item: CampaignListItem, isSelected: boolean) => (
    <>
      {item.status === "activation_failed" && item.retryNeedsBudget && canManage && (
        <Button
          size="xs"
          variant="outline"
          nativeButton={false}
          title="The vehicle is now 120+ days. Retry from the vehicle page with a daily budget."
          render={<Link href={`/inventory/${item.vehicleId}`} />}
        >
          <RotateCw className="size-3" aria-hidden />
          Review retry
        </Button>
      )}
      {item.status === "activation_failed" && !(item.retryNeedsBudget && canManage) && (
        <Button
          size="xs"
          variant="outline"
          disabled={
            !canManage || isMutating || item.retryBlockedReason !== null
          }
          title={
            !canManage
              ? `${getRoleLabel(role)} cannot retry campaigns`
              : (item.retryBlockedReason ?? undefined)
          }
          onClick={() => onRetry(item.id)}
        >
          <RotateCw className="size-3" aria-hidden />
          Retry
        </Button>
      )}
      {item.status === "active" && (
        <Button
          size="xs"
          variant="outline"
          disabled={!canManage || isMutating}
          title={
            !canManage
              ? `${getRoleLabel(role)} cannot cancel campaigns`
              : undefined
          }
          onClick={() => onCancel(item.id)}
        >
          <Ban className="size-3" aria-hidden />
          Cancel
        </Button>
      )}
      <Button
        size="xs"
        variant={isSelected ? "secondary" : "ghost"}
        aria-haspopup="dialog"
        aria-label={`View details and history for ${item.id.toUpperCase()}`}
        onClick={() => onSelectCampaign(item.id)}
      >
        Details
      </Button>
    </>
  );

  return (
    <>
      {/* Below xl: one card per campaign, same fields and actions as the table. */}
      <ul className="space-y-3 xl:hidden" aria-label="Campaigns">
        {items.map((item) => {
          const isSelected = selectedCampaignId === item.id;
          return (
            <li
              key={item.id}
              data-state={isSelected ? "selected" : undefined}
              className="rounded-xl border bg-card p-4 shadow-xs data-[state=selected]:border-foreground data-[state=selected]:ring-1 data-[state=selected]:ring-foreground"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/inventory/${item.vehicleId}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {item.make} {item.model}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {item.stockReference} · {item.id.toUpperCase()} ·{" "}
                    {item.dealershipName}
                  </p>
                </div>
                <CampaignStatusBadge status={item.status} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">
                    Intervention
                  </dt>
                  <dd>
                    {item.actionLabel}{" "}
                    <span className="text-muted-foreground">
                      · {item.channel}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Daily cost</dt>
                  <dd className="tabular-nums">
                    {formatCampaignDailyCost(item.dailyCostEur, item.type)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">
                    In stock · created
                  </dt>
                  <dd className="tabular-nums">
                    {formatDays(item.daysInStock)} ·{" "}
                    {formatDate(item.createdAt)}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t pt-3">
                {rowActions(item, isSelected)}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-hidden rounded-xl border bg-card shadow-xs xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Vehicle</TableHead>
              <TableHead scope="col">Dealership</TableHead>
              <TableHead scope="col">Intervention &amp; channel</TableHead>
              <SortableHeader
                label="Daily cost"
                field="dailyCostEur"
                activeField={sortBy}
                sortOrder={sortOrder}
                onSortChange={onSortChange}
                align="right"
              />
              <SortableHeader
                label="In stock"
                field="daysInStock"
                activeField={sortBy}
                sortOrder={sortOrder}
                onSortChange={onSortChange}
                align="right"
              />
              <TableHead scope="col">Status</TableHead>
              <SortableHeader
                label="Created"
                field="createdAt"
                activeField={sortBy}
                sortOrder={sortOrder}
                onSortChange={onSortChange}
              />
              <TableHead scope="col" className="text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const isSelected = selectedCampaignId === item.id;
              return (
                <TableRow
                  key={item.id}
                  data-state={isSelected ? "selected" : undefined}
                >
                  <TableCell>
                    <Link
                      href={`/inventory/${item.vehicleId}`}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {item.make} {item.model}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {item.stockReference} · {item.id.toUpperCase()}
                    </div>
                  </TableCell>
                  <TableCell>{item.dealershipName}</TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="text-sm">{item.actionLabel}</div>
                    <div className="text-xs text-muted-foreground">
                      {item.channel}
                    </div>
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      item.dailyCostEur === null &&
                        "text-muted-foreground italic",
                    )}
                  >
                    {formatCampaignDailyCost(item.dailyCostEur, item.type)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatDays(item.daysInStock)}
                  </TableCell>
                  <TableCell>
                    <CampaignStatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {formatDate(item.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {rowActions(item, isSelected)}
                    </div>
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
