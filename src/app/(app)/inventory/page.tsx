import type { Metadata } from "next";

import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Inventory"
      description="Search, filter and sort every vehicle in stock."
      planned={[
        "Server-side search, filters, sorting and pagination (10 / 20 / 50 per page)",
        "Stock reference, make, model, price, date added, days in stock, status",
        "Recommended next action and link to vehicle detail",
      ]}
    />
  );
}
