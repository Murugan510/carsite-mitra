import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { InventoryPage } from "@/features/inventory/components/inventory-page";
import { InventorySkeleton } from "@/features/inventory/components/inventory-skeleton";

export const metadata: Metadata = { title: "Stock" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader
            title="Stock"
            description="Search, filter and sort vehicles across HSR Layout, Whitefield and Indiranagar."
          />
          <InventorySkeleton />
        </>
      }
    >
      <InventoryPage />
    </Suspense>
  );
}
