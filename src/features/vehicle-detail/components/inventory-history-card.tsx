import { History } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatEur, formatTime } from "@/lib/format";
import type { InventoryHistoryRecord } from "@/types/domain";

type Props = {
  history: InventoryHistoryRecord[];
};

function describeEvent(record: InventoryHistoryRecord): string {
  switch (record.type) {
    case "added_to_stock":
      return `Added to stock at ${formatEur(record.priceEur)}`;
    case "price_changed":
      return `Price adjusted from ${formatEur(record.fromEur)} to ${formatEur(record.toEur)}`;
    case "status_changed":
      return `Status changed from ${record.from} to ${record.to}`;
  }
}

export function InventoryHistoryCard({ history }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Inventory history</CardTitle>
        <CardDescription>Append-only lifecycle events for this vehicle.</CardDescription>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <EmptyState icon={History} title="No inventory history recorded" />
        ) : (
          <ol className="space-y-3">
            {history.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b pb-2.5 text-sm last:border-b-0 last:pb-0"
              >
                <span className="font-medium">{describeEvent(event)}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDate(event.occurredAt)} · {formatTime(event.occurredAt)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
