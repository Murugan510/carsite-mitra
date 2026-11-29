import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AGEING_BG_CLASS } from "@/lib/ageing-styles";
import { getAgeingCategoryLabel } from "@/lib/rules/ageing";
import type { VehicleFlagExplanation } from "@/lib/rules/recommendation";
import { cn } from "@/lib/utils";

type Props = {
  explanation: VehicleFlagExplanation;
};

export function SalesHealthCard({ explanation }: Props) {
  const Icon = explanation.flagged ? AlertTriangle : CheckCircle2;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Sales Health</CardTitle>
          <Badge variant="outline" className="gap-1.5">
            <span
              className={cn("size-2 rounded-full", AGEING_BG_CLASS[explanation.ageingCategory])}
              aria-hidden
            />
            {getAgeingCategoryLabel(explanation.ageingCategory)}
          </Badge>
        </div>
        <CardDescription>
          Deterministic ageing assessment based on calendar days in stock.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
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
      </CardContent>
    </Card>
  );
}
