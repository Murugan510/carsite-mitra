import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { formatDate, formatDays, formatEur, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgeingCategory, Dealership, Vehicle, VehicleStatus } from "@/types/domain";

type Props = {
  vehicle: Vehicle;
  dealership: Dealership;
  daysInStock: number;
  ageingCategory: AgeingCategory;
};

const STATUS_BADGE: Record<
  VehicleStatus,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  available: { label: "Available", variant: "outline" },
  reserved: { label: "Reserved", variant: "secondary" },
  sold: { label: "Sold", variant: "default" },
};

export function VehicleOverviewCard({
  vehicle,
  dealership,
  daysInStock,
  ageingCategory,
}: Props) {
  const statusMeta = STATUS_BADGE[vehicle.status];

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>
              {vehicle.year} {vehicle.make} {vehicle.model}
            </CardTitle>
            <CardDescription className="font-mono text-xs">
              {vehicle.stockReference} · {vehicle.registration}
            </CardDescription>
          </div>
          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Price</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatEur(vehicle.priceEur)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Days in stock</dt>
            <dd className="flex items-center gap-2 text-lg font-semibold tabular-nums">
              <span
                className={cn("size-2.5 rounded-full", AGEING_BG_CLASS[ageingCategory])}
                aria-hidden
              />
              {formatDays(daysInStock)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Dealership</dt>
            <dd className="text-sm font-medium">
              {dealership.name}, {dealership.city}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Added / Details</dt>
            <dd className="text-sm text-muted-foreground tabular-nums">
              {formatDate(vehicle.dateAdded)} · Mfg {vehicle.manufacturingYear ?? "Unavailable"} ·{" "}
              {vehicle.category} · {formatNumber(vehicle.mileageKm)} km
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
