import type { Metadata } from "next";
import { Suspense } from "react";

import { VehicleDetailPage } from "@/features/vehicle-detail/components/vehicle-detail-page";
import { VehicleDetailSkeleton } from "@/features/vehicle-detail/components/vehicle-detail-skeleton";

export const metadata: Metadata = { title: "Vehicle details" };

async function VehicleDetailRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VehicleDetailPage vehicleId={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<VehicleDetailSkeleton />}>
      <VehicleDetailRoute params={params} />
    </Suspense>
  );
}
