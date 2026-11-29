import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: ReactNode;
  tone?: "default" | "warning";
};

export function StatCard({ label, value, icon: Icon, hint, tone = "default" }: Props) {
  const isWarning = tone === "warning";

  return (
    <Card className={cn(isWarning && "bg-warning/[0.02] ring-warning/30")}>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            isWarning ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
      </CardHeader>
      <CardContent className="space-y-1.5">
        <p
          className={cn(
            "text-3xl font-bold tracking-tight tabular-nums",
            isWarning ? "text-warning-foreground" : "text-foreground",
          )}
        >
          {value}
        </p>
        {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
