import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { describeDealershipScope, formatEur, formatNumber } from "@/lib/format";
import type { DealershipPerformanceRow } from "@/types/performance";

type Props = {
  rows: DealershipPerformanceRow[];
};

export function DealershipPerformanceTable({ rows }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>By dealership</CardTitle>
        <CardDescription>
          Campaign activity and demo sale outcomes{" "}
          {describeDealershipScope(rows.map((r) => r.dealershipName))}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Dealership</TableHead>
              <TableHead scope="col" className="text-right">Active</TableHead>
              <TableHead scope="col" className="text-right">Active spend/day</TableHead>
              <TableHead scope="col" className="text-right">Completed</TableHead>
              <TableHead scope="col" className="text-right">Sold after activation</TableHead>
              <TableHead scope="col" className="text-right">Observed sale rate</TableHead>
              <TableHead scope="col" className="text-right">Avg days to sale</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((r) => (
              <TableRow key={r.dealershipId}>
                <TableHead scope="row" className="font-medium text-foreground">
                  {r.dealershipName}
                </TableHead>
                <TableCell className="text-right">{formatNumber(r.activeCampaigns)}</TableCell>
                <TableCell className="text-right">{formatEur(r.activeDailySpendEur)}/day</TableCell>
                <TableCell className="text-right">{formatNumber(r.completedCampaigns)}</TableCell>
                <TableCell className="text-right">{formatNumber(r.soldAfterActivation)}</TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {r.observedSaleRatePct === null ? "N/A" : `${r.observedSaleRatePct.toFixed(1)}%`}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {r.averageDaysToSale === null ? "Insufficient data" : `${r.averageDaysToSale.toFixed(1)} d`}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
