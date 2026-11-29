import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDailyCost, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChannelPerformanceRow } from "@/types/performance";

type Props = {
  rows: ChannelPerformanceRow[];
};

export function ChannelPerformanceTable({ rows }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>By channel</CardTitle>
        <CardDescription>
          Promotional channels compared using stated rule costs and demo outcomes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Channel</TableHead>
              <TableHead scope="col" className="text-right">Stated cost</TableHead>
              <TableHead scope="col" className="text-right">Total</TableHead>
              <TableHead scope="col" className="text-right">Active</TableHead>
              <TableHead scope="col" className="text-right">Failed</TableHead>
              <TableHead scope="col" className="text-right">Sold after activation</TableHead>
              <TableHead scope="col" className="text-right">Observed sale rate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((r) => (
              <TableRow key={r.channel}>
                <TableHead scope="row" className="font-medium text-foreground">
                  <div>{r.channel}</div>
                  <div className="text-xs font-normal text-muted-foreground">{r.actionLabel}</div>
                </TableHead>
                <TableCell
                  className={cn(
                    "text-right",
                    r.statedDailyCostEur === null && "text-muted-foreground italic",
                  )}
                >
                  {formatDailyCost(r.statedDailyCostEur)}
                </TableCell>
                <TableCell className="text-right">{formatNumber(r.totalCampaigns)}</TableCell>
                <TableCell className="text-right">{formatNumber(r.activeCampaigns)}</TableCell>
                <TableCell className="text-right">{formatNumber(r.failedActivations)}</TableCell>
                <TableCell className="text-right">{formatNumber(r.soldAfterActivation)}</TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {r.observedSaleRatePct === null ? "N/A" : `${r.observedSaleRatePct.toFixed(1)}%`}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
