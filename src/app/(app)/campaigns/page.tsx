import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { CampaignsPage } from "@/features/campaigns/components/campaigns-page";
import { CampaignsSkeleton } from "@/features/campaigns/components/campaigns-skeleton";

export const metadata: Metadata = { title: "Campaigns" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader
            title="Campaigns"
            description="Active, failed and ended (cancelled, sold or upgraded) promotional campaigns in your dealerships. Open Details for a campaign's outcome and history."
          />
          <CampaignsSkeleton />
        </>
      }
    >
      <CampaignsPage />
    </Suspense>
  );
}
