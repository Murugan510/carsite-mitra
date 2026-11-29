import { CarFront } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <CarFront className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">Carsite Mitra</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Dealership inventory and sales intelligence. Project setup is complete;
        feature screens are not built yet.
      </p>
    </main>
  );
}
