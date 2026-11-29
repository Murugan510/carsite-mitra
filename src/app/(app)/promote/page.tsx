import type { Metadata } from "next";
import { Suspense } from "react";

import { PromotePage } from "@/features/promote/components/promote-page";

export const metadata: Metadata = { title: "Promote" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PromotePage />
    </Suspense>
  );
}
