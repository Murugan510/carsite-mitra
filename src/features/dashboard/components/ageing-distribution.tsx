import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { formatDailyCost, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgeingBucket } from "@/types/dashboard";

type Props = {
  buckets: AgeingBucket[];
  total: number;
};

export function AgeingDistribution({ buckets, total }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle id="ageing-heading">Vehicles by ageing category</CardTitle>
        <CardDescription>Bands and suggested actions follow the illustrative rules in the brief.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul aria-labelledby="ageing-heading" className="space-y-4">
          {buckets.map((b) => {
            const share = total === 0 ? 0 : Math.round((b.count / total) * 100);
            return (
              <li key={b.category} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <span className={cn("size-2.5 rounded-full", AGEING_BG_CLASS[b.category])} aria-hidden />
                    {b.label}
                  </span>
                  <span className="tabular-nums">
                    <span className="font-semibold">{formatNumber(b.count)}</span>
                    <span className="text-muted-foreground"> · {share}%</span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className={cn("h-full rounded-full", AGEING_BG_CLASS[b.category])}
                    style={{ width: `${share}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {b.actionLabel} · {formatDailyCost(b.dailyCostEur)}
                </p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
