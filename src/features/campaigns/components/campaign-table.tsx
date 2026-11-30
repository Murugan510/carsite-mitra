import { ArrowDown, ArrowUp, ArrowUpDown, Ban, RotateCw } from "lucide-react";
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
import { formatCampaignDailyCost, formatDate, formatDays } from "@/lib/format";
import { canRetryOrCancelCampaign, getRoleLabel } from "@/lib/rules/permissions";
import { cn } from "@/lib/utils";
import type { CampaignListItem, CampaignSortField } from "@/types/campaigns";
import type { CampaignStatus, UserRole } from "@/types/domain";
import type { SortOrder } from "@/types/inventory";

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

const CAMPAIGN_BADGE: Record<
  CampaignStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  active: { label: "Active", variant: "default" },
  activation_failed: { label: "Activation failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
  stopped: { label: "Stopped (sold)", variant: "secondary" },
  upgraded: { label: "Upgraded", variant: "secondary" },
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
          "inline-flex items-center gap-1 rounded-sm uppercase outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
          isActive && "text-foreground",
          align === "right" && "flex-row-reverse",
        )}
      >
        {label}
        <Icon className={cn("size-3.5", isActive ? "text-primary" : "opacity-60")} aria-hidden />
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

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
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
            const badge = CAMPAIGN_BADGE[item.status];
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
                  <div className="text-xs text-muted-foreground">{item.channel}</div>
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right tabular-nums",
                    item.dailyCostEur === null && "text-muted-foreground italic",
                  )}
                >
                  {formatCampaignDailyCost(item.dailyCostEur, item.type)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDays(item.daysInStock)}
                </TableCell>
                <TableCell>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {formatDate(item.createdAt)}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {item.status === "activation_failed" && (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={!canManage || isMutating}
                        title={
                          !canManage
                            ? `${getRoleLabel(role)} cannot retry campaigns`
                            : undefined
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
                      onClick={() => onSelectCampaign(item.id)}
                    >
                      History
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
