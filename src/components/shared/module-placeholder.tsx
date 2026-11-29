import { Construction } from "lucide-react";

import { PageHeader } from "./page-header";

type Props = {
  title: string;
  description: string;
  planned: string[];
};

/** Placeholder for modules not built yet, so navigation never dead-ends. */
export function ModulePlaceholder({ title, description, planned }: Props) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <section
        aria-label={`${title} status`}
        className="flex flex-col items-start gap-3 rounded-xl border border-dashed p-6"
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <Construction className="size-4 text-muted-foreground" aria-hidden />
          Not built yet
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {planned.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
