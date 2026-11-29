import { AlertTriangle, CheckCircle2, Info } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { getAgeingCategoryLabel } from "@/lib/rules/ageing";
import type { OlderModelAssessment } from "@/lib/rules/older-model";
import type { VehicleFlagExplanation } from "@/lib/rules/recommendation";
import { cn } from "@/lib/utils";

type Props = {
  explanation: VehicleFlagExplanation;
  olderModel: OlderModelAssessment;
};

export function SalesHealthCard({ explanation, olderModel }: Props) {
  const Icon = explanation.flagged ? AlertTriangle : CheckCircle2;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Risk assessment</CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="gap-1.5">
              <span
                className={cn("size-2 rounded-full", AGEING_BG_CLASS[explanation.ageingCategory])}
                aria-hidden
              />
              {getAgeingCategoryLabel(explanation.ageingCategory)}
            </Badge>
            {olderModel.isOlderModel && (
              <Badge
                variant="outline"
                className="border-warning/40 bg-warning/10 text-warning-foreground"
              >
                Older Model
              </Badge>
            )}
          </div>
        </div>
        <CardDescription>
          Deterministic stock-ageing assessment and secondary older-model risk signal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-2.5">
          <Icon
            className={cn(
              "mt-0.5 size-4 shrink-0",
              explanation.flagged ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
            )}
            aria-hidden
          />
          <div className="space-y-1">
            <p className="text-sm font-medium">{explanation.headline}</p>
            <p className="text-sm text-muted-foreground">{explanation.detail}</p>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-border bg-muted/25 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Info className="size-3.5 text-muted-foreground" aria-hidden />
              Older Model Risk Signal
            </span>
            <Badge
              variant={olderModel.isOlderModel ? "outline" : "secondary"}
              className={cn(
                olderModel.isOlderModel &&
                  "border-warning/40 bg-warning/10 text-warning-foreground",
              )}
            >
              {olderModel.label}
            </Badge>
          </div>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <dt className="text-muted-foreground">Manufacturing year</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {olderModel.manufacturingYear ?? "Manufacturing year unavailable"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Vehicle age</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {olderModel.vehicleAgeYears === null
                  ? "—"
                  : `${olderModel.vehicleAgeYears} ${olderModel.vehicleAgeYears === 1 ? "year" : "years"}`}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">{olderModel.explanation}</p>
        </div>
      </CardContent>
    </Card>
  );
}
