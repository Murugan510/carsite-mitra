import type { Metadata } from "next";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = { title: "Campaigns" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Campaigns"
      description="Recommendation decisions and campaign lifecycle."
      planned={[
        "Activate, reject or defer recommendations (role-aware)",
        "Campaign status, history, failure and retry",
      ]}
    />
  );
}
