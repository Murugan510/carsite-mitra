import type { Metadata } from "next";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = { title: "Sales Health" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Sales Health"
      description="Ageing risk and why vehicles are flagged."
      planned={[
        "Ageing risk by band and dealership",
        "Flag explanations and recommended next actions",
      ]}
    />
  );
}
