import { ArrowRight, CheckCircle2 } from "lucide-react";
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
};

export function AttentionQueue({ items, total }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Needs attention</CardTitle>
        <CardDescription>
          {total > items.length
            ? `Oldest ${items.length} of ${formatNumber(total)} vehicles past a promotion threshold with no active campaign.`
            : "Vehicles past a promotion threshold with no active campaign, oldest first."}
        </CardDescription>
        <CardAction>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            View inventory
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No vehicles need attention"
            description="Every vehicle aged 60+ days has an active campaign."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Vehicle</TableHead>
                <TableHead scope="col">Dealership</TableHead>
                <TableHead scope="col" className="text-right">In stock</TableHead>
                <TableHead scope="col">Recommended action</TableHead>
                <TableHead scope="col" className="text-right">Stated cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.vehicleId}>
                  <TableCell>
                    <Link
                      href={`/inventory/${item.vehicleId}`}
                      className="font-medium hover:text-primary hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {item.make} {item.model}
                    </Link>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {item.stockReference}
                      {item.status === "reserved" && <Badge variant="secondary">Reserved</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>{item.dealershipName}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={cn("size-2 rounded-full", AGEING_BG_CLASS[item.ageingCategory])}
                        aria-hidden
                      />
                      {formatDays(item.daysInStock)}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">{item.recommendedActionLabel}</TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      item.dailyCostEur === null && "text-muted-foreground italic",
                    )}
                  >
                    {formatDailyCost(item.dailyCostEur)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
