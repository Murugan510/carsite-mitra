import { cn } from "@/lib/utils";
import type { StockView } from "@/types/inventory";

export const STOCK_VIEW_META: Record<StockView, { label: string; description: string }> = {
  all: {
    label: "All stock",
    description: "Every vehicle currently in stock. Use the status filter to see sold vehicles.",
  },
  "at-risk": {
    label: "At risk",
    description:
      "In-stock vehicles aged 60+ days, including reserved, rejected and deferred, with why each is flagged.",
  },
  ready: {
    label: "Ready to promote",
    description:
      "Available vehicles aged 60+ days with no rejected or deferred decision: activate, retry or cancel promotions.",
  },
};

type Props = {
  views: readonly StockView[];
  active: StockView;
  counts?: Record<StockView, number>;
  onChange: (view: StockView) => void;
};

/** Role-aware view switcher. Views a role can't use are never rendered. */
export function StockViewTabs({ views, active, counts, onChange }: Props) {
  if (views.length < 2) return null;

  return (
    <div role="group" aria-label="Stock views" className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1">
      {views.map((view) => {
        const selected = view === active;
        return (
          <button
            key={view}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(view)}
            className={cn(
              "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selected
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {STOCK_VIEW_META[view].label}
            {counts && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs tabular-nums",
                  selected ? "bg-primary-foreground/20" : "bg-muted",
                )}
              >
                {counts[view]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
