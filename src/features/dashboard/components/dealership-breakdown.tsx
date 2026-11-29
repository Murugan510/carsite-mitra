import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgeingBucket, DealershipSummary } from "@/types/dashboard";

type Props = {
  dealerships: DealershipSummary[];
  buckets: AgeingBucket[];
};

function DealershipAgeingBar({
  dealership,
  buckets,
}: {
  dealership: DealershipSummary;
  buckets: AgeingBucket[];
}) {
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      {buckets.map((b) => {
        const count = dealership.ageing[b.category];
        const share = dealership.inStock === 0 ? 0 : (count / dealership.inStock) * 100;
        return count > 0 ? (
          <div
            key={b.category}
            className={cn("h-full", AGEING_BG_CLASS[b.category])}
            style={{ width: `${share}%` }}
            title={`${b.label}: ${formatNumber(count)}`}
          />
        ) : null;
      })}
    </div>
  );
}

export function DealershipBreakdown({ dealerships, buckets }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>By dealership</CardTitle>
        <CardDescription>Stock health compared across the three locations.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="hidden xl:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Dealership
                </TableHead>
                <TableHead scope="col" className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  In stock
                </TableHead>
                <TableHead scope="col" className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Avg days
                </TableHead>
                {buckets.map((b) => (
                  <TableHead
                    key={b.category}
                    scope="col"
                    className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span className={cn("size-2 shrink-0 rounded-full", AGEING_BG_CLASS[b.category])} aria-hidden />
                      {b.label}
                    </span>
                  </TableHead>
                ))}
                <TableHead scope="col" className="hidden w-28 text-xs font-semibold uppercase tracking-wider text-muted-foreground 2xl:table-cell">
                  Ageing mix
                </TableHead>
                <TableHead scope="col" className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Attention
                </TableHead>
                <TableHead scope="col" className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Active campaigns
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {dealerships.map((d) => (
                <TableRow key={d.id}>
                  <TableHead scope="row" className="py-3 font-medium text-foreground">
                    {d.name}
                  </TableHead>
                  <TableCell className="py-3 text-right font-medium text-foreground">
                    {formatNumber(d.inStock)}
                  </TableCell>
                  <TableCell className="py-3 text-right text-muted-foreground">
                    {d.averageDaysInStock.toFixed(1)}
                  </TableCell>
                  {buckets.map((b) => (
                    <TableCell key={b.category} className="py-3 text-right text-muted-foreground">
                      {formatNumber(d.ageing[b.category])}
                    </TableCell>
                  ))}
                  <TableCell className="hidden py-3 2xl:table-cell">
                    <DealershipAgeingBar dealership={d} buckets={buckets} />
                  </TableCell>
                  <TableCell
                    className={cn(
                      "py-3 text-right font-semibold",
                      d.requiringAttention > 0 ? "text-warning-foreground" : "text-foreground",
                    )}
                  >
                    {formatNumber(d.requiringAttention)}
                  </TableCell>
                  <TableCell className="py-3 text-right font-medium text-foreground">
                    {formatNumber(d.activeCampaigns)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="divide-y divide-border xl:hidden">
          {dealerships.map((d) => (
            <div key={d.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">{d.name}</h3>
                <p className="text-xs text-muted-foreground tabular-nums">
                  <span className="font-semibold text-foreground">{formatNumber(d.inStock)}</span> in stock ·{" "}
                  <span className="font-medium text-foreground">{d.averageDaysInStock.toFixed(1)}</span> avg days
                </p>
              </div>

              <DealershipAgeingBar dealership={d} buckets={buckets} />

              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                {buckets.map((b) => (
                  <div key={b.category} className="flex items-center justify-between rounded-lg bg-muted/50 px-2.5 py-1.5">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className={cn("size-2 shrink-0 rounded-full", AGEING_BG_CLASS[b.category])} aria-hidden />
                      {b.label}
                    </span>
                    <span className="font-semibold text-foreground">{formatNumber(d.ageing[b.category])}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-muted-foreground">
                  Requiring attention:{" "}
                  <span
                    className={cn(
                      "font-semibold",
                      d.requiringAttention > 0 ? "text-warning-foreground" : "text-foreground",
                    )}
                  >
                    {formatNumber(d.requiringAttention)}
                  </span>
                </span>
                <span className="text-muted-foreground">
                  Active campaigns: <span className="font-semibold text-foreground">{formatNumber(d.activeCampaigns)}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
