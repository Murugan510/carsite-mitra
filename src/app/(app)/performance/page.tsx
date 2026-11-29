import type { Metadata } from "next";

import { PerformancePage } from "@/features/performance/components/performance-page";

export const metadata: Metadata = { title: "Insights" };

export default function Page() {
  return <PerformancePage />;
}
