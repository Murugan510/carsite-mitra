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
  const rows = buckets.map((bucket) => ({
    ...bucket,
    share: total === 0 ? 0 : Math.round((bucket.count / total) * 100),
    exactShare: total === 0 ? 0 : (bucket.count / total) * 100,
  }));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle id="ageing-heading">Vehicles by ageing category</CardTitle>
        <CardDescription>Bands and suggested actions follow the illustrative rules in the brief.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div
          className="flex h-3 w-full overflow-hidden rounded-full bg-muted p-0.5"
          role="img"
          aria-label="Stock distribution across ageing categories"
        >
          {rows.map((b) =>
            b.count > 0 ? (
              <div
                key={b.category}
                className={cn("h-full first:rounded-l-full last:rounded-r-full", AGEING_BG_CLASS[b.category])}
                style={{ width: `${b.exactShare}%` }}
                title={`${b.label}: ${formatNumber(b.count)} (${b.share}%)`}
              />
            ) : null,
          )}
        </div>

        <ul aria-labelledby="ageing-heading" className="divide-y divide-border">
          {rows.map((b) => (
            <li key={b.category} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span className="flex items-center gap-2 font-medium text-foreground">
                  <span className={cn("size-2.5 shrink-0 rounded-full", AGEING_BG_CLASS[b.category])} aria-hidden />
                  {b.label}
                </span>
                <span className="tabular-nums">
                  <span className="font-semibold text-foreground">{formatNumber(b.count)}</span>
                  <span className="text-muted-foreground"> · {b.share}%</span>
                </span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pl-4.5 text-xs">
                <span className="text-muted-foreground">{b.actionLabel}</span>
                <span
                  className={cn(
                    "shrink-0 tabular-nums",
                    b.dailyCostEur === null ? "italic text-muted-foreground" : "font-medium text-foreground",
                  )}
                >
                  {formatDailyCost(b.dailyCostEur, { noPromotion: b.category === "0-59" })}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
