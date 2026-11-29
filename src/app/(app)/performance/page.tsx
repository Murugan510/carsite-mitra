import type { Metadata } from "next";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = { title: "Performance" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Performance"
      description="Campaign and inventory outcome indicators."
      planned={[
        "Campaign activity against inventory outcomes (sample data, no causal claims)",
      ]}
    />
  );
}
