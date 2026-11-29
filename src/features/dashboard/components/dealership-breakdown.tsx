import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber } from "@/lib/format";
import type { AgeingBucket, DealershipSummary } from "@/types/dashboard";

type Props = {
  dealerships: DealershipSummary[];
  buckets: AgeingBucket[];
};

export function DealershipBreakdown({ dealerships, buckets }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>By dealership</CardTitle>
        <CardDescription>Stock health compared across the three locations.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Dealership</TableHead>
              <TableHead scope="col" className="text-right">In stock</TableHead>
              <TableHead scope="col" className="text-right">Avg days</TableHead>
              {buckets.map((b) => (
                <TableHead key={b.category} scope="col" className="text-right">
                  {b.label}
                </TableHead>
              ))}
              <TableHead scope="col" className="text-right">Attention</TableHead>
              <TableHead scope="col" className="text-right">Active campaigns</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {dealerships.map((d) => (
              <TableRow key={d.id}>
                <TableHead scope="row" className="font-medium text-foreground">
                  {d.name}
                </TableHead>
                <TableCell className="text-right">{formatNumber(d.inStock)}</TableCell>
                <TableCell className="text-right">{d.averageDaysInStock.toFixed(1)}</TableCell>
                {buckets.map((b) => (
                  <TableCell key={b.category} className="text-right">
                    {formatNumber(d.ageing[b.category])}
                  </TableCell>
                ))}
                <TableCell className="text-right font-medium">{formatNumber(d.requiringAttention)}</TableCell>
                <TableCell className="text-right">{formatNumber(d.activeCampaigns)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
