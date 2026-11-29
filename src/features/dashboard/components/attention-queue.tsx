import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { formatDailyCost, formatDays, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AttentionItem } from "@/types/dashboard";

type Props = {
  items: AttentionItem[];
  total: number;
  reservedBlockedCount?: number;
  /** Hide the module link for roles that cannot open Stock. */
  showStockLink?: boolean;
};

function ReservedNotice() {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warning-foreground">
      <Lock className="size-3 shrink-0" aria-hidden />
      Activation blocked while reserved
    </span>
  );
}

export function AttentionQueue({
  items,
  total,
  reservedBlockedCount = 0,
  showStockLink = true,
}: Props) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Needs attention</CardTitle>
        <CardDescription>
          {total > items.length
            ? `Oldest ${items.length} of ${formatNumber(total)} available vehicles past a promotion threshold, with no active campaign and no recorded decision.`
            : "Available vehicles past a promotion threshold, with no active campaign and no recorded decision, oldest first."}
          {reservedBlockedCount > 0 && (
            <>
              {" "}
              <span className="text-foreground/80">
                {formatNumber(reservedBlockedCount)} reserved 60+ day{" "}
                {reservedBlockedCount === 1 ? "vehicle is" : "vehicles are"} excluded (activation
                blocked).
              </span>
            </>
          )}
        </CardDescription>
        {showStockLink && (
          <CardAction>
            <Link
              href="/inventory"
              className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-primary transition-colors hover:text-primary/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              View stock
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No vehicles need attention"
            description="No available vehicle aged 60+ days is awaiting a promotion decision."
          />
        ) : (
          <>
            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Vehicle
                    </TableHead>
                    <TableHead scope="col" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Dealership
                    </TableHead>
                    <TableHead scope="col" className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      In stock
                    </TableHead>
                    <TableHead scope="col" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Recommended action
                    </TableHead>
                    <TableHead scope="col" className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Stated cost
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.vehicleId}>
                      <TableCell className="py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/inventory/${item.vehicleId}`}
                            className="font-medium text-foreground hover:text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            {item.make} {item.model}
                          </Link>
                          {item.status === "reserved" && (
                            <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning-foreground">
                              Reserved
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <span className="font-mono text-[11px]">{item.stockReference}</span>
                          {item.status === "reserved" && <ReservedNotice />}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-muted-foreground">{item.dealershipName}</TableCell>
                      <TableCell className="py-3 text-right font-medium tabular-nums">
                        <span className="inline-flex items-center justify-end gap-2">
                          <span
                            className={cn("size-2 shrink-0 rounded-full", AGEING_BG_CLASS[item.ageingCategory])}
                            aria-hidden
                          />
                          {formatDays(item.daysInStock)}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-[200px] py-3 whitespace-normal text-xs leading-snug text-foreground">
                        {item.recommendedActionLabel}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "py-3 text-right tabular-nums",
                          item.dailyCostEur === null ? "italic text-muted-foreground" : "font-medium text-foreground",
                        )}
                      >
                        {formatDailyCost(item.dailyCostEur)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y divide-border lg:hidden">
              {items.map((item) => (
                <li key={item.vehicleId} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/inventory/${item.vehicleId}`}
                          className="font-medium text-foreground hover:text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          {item.make} {item.model}
                        </Link>
                        {item.status === "reserved" && (
                          <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning-foreground">
                            Reserved
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono text-[11px]">{item.stockReference}</span> · {item.dealershipName}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums">
                      <span
                        className={cn("size-2 shrink-0 rounded-full", AGEING_BG_CLASS[item.ageingCategory])}
                        aria-hidden
                      />
                      {formatDays(item.daysInStock)}
                    </span>
                  </div>

                  {item.status === "reserved" && (
                    <div>
                      <ReservedNotice />
                    </div>
                  )}

                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
                    <span className="text-muted-foreground">{item.recommendedActionLabel}</span>
                    <span
                      className={cn(
                        "shrink-0 tabular-nums",
                        item.dailyCostEur === null ? "italic text-muted-foreground" : "font-medium text-foreground",
                      )}
                    >
                      {formatDailyCost(item.dailyCostEur)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
