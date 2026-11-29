import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { SalesHealthPage } from "@/features/sales-health/components/sales-health-page";
import { SalesHealthSkeleton } from "@/features/sales-health/components/sales-health-skeleton";

export const metadata: Metadata = { title: "Risks" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader
            title="Risks"
            description="Ageing risk explanations and recommended next actions for vehicles aged 60+ days."
          />
          <SalesHealthSkeleton />
        </>
      }
    >
      <SalesHealthPage />
    </Suspense>
  );
}
