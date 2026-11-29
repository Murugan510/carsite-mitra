import type { AgeingCategory } from "@/types/domain";

/** Visual mapping only; thresholds live in `@/lib/rules/ageing`. */
export const AGEING_BG_CLASS: Record<AgeingCategory, string> = {
  "0-59": "bg-ageing-1",
  "60-89": "bg-ageing-2",
  "90-119": "bg-ageing-3",
  "120+": "bg-ageing-4",
};
