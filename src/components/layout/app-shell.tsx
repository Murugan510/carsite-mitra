import { CarFront } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

import { NavLinks } from "./nav-links";
import { RoleSwitcher } from "./role-switcher";

function Brand() {
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <CarFront className="size-4" aria-hidden />
      </span>
      Carsite Mitra
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-3 focus:ring-ring/50"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r bg-sidebar p-4 md:flex">
        <Brand />
        <nav aria-label="Main">
          <Suspense fallback={null}>
            <NavLinks orientation="vertical" />
          </Suspense>
        </nav>
        <p className="mt-auto text-xs text-muted-foreground">
          Case-study prototype. All data is sample data.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex flex-col gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex items-center justify-between gap-3 md:hidden">
            <Brand />
          </div>
          <nav aria-label="Main" className="-mx-1 md:hidden">
            <Suspense fallback={null}>
              <NavLinks orientation="horizontal" />
            </Suspense>
          </nav>
          <p className="hidden text-sm text-muted-foreground md:block">
            Dealer group · 3 Bengaluru dealerships
          </p>
          <div className="flex items-center gap-3">
            <RoleSwitcher />
            <Badge variant="outline" className="hidden md:inline-flex">
              Demo data
            </Badge>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 outline-none md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
