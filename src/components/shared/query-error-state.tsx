import { AlertTriangle, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";

type Props = {
  title: string;
  error: Error;
  onRetry: () => void;
  isRetrying?: boolean;
};

/** Failed request. Never rendered as "zero results", so the user isn't misled. */
export function QueryErrorState({ title, error, onRetry, isRetrying = false }: Props) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-6"
    >
      <div className="flex items-center gap-2 font-medium">
        <AlertTriangle className="size-4 text-destructive" aria-hidden />
        {title}
      </div>
      <p className="text-sm text-muted-foreground">{error.message || "Something went wrong."}</p>
      <Button variant="outline" size="sm" onClick={onRetry} disabled={isRetrying}>
        <RotateCw className={isRetrying ? "animate-spin" : undefined} aria-hidden />
        {isRetrying ? "Retrying…" : "Try again"}
      </Button>
    </div>
  );
}
