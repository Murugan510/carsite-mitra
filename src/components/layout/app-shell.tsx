import { CarFront } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

import { DealerScope } from "./dealer-scope";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { NavLinks } from "./nav-links";
import { RoleSwitcher } from "./role-switcher";
import { RouteGuard } from "./route-guard";

function Brand({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2.5 rounded-lg text-base font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span
        className={
          onDark
            ? "flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs"
            : "flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs"
        }
      >
        <CarFront className="size-4" aria-hidden />
      </span>
      <span>Carsite Mitra</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm font-medium text-foreground shadow-md ring-1 ring-border focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-3 focus:ring-ring/50"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex h-14 shrink-0 items-center border-b border-sidebar-border px-5">
          <Brand onDark />
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
          <Suspense fallback={null}>
            <NavLinks orientation="vertical" />
          </Suspense>
        </nav>
        <div className="mt-auto border-t border-sidebar-border px-4 py-3">
          <p className="text-xs leading-relaxed text-sidebar-foreground/60">
            Case-study prototype. All data is sample data.
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <header className="sticky top-0 z-20 flex flex-col gap-2.5 border-b border-border bg-card/95 px-4 py-3 backdrop-blur md:h-14 md:flex-row md:items-center md:justify-between md:px-8 md:py-0">
          <div className="flex items-center justify-between gap-2 md:hidden">
            <Brand />
          </div>
          <p className="hidden text-sm text-muted-foreground md:flex md:items-center md:gap-2">
            <span className="font-medium text-foreground">Dealer group</span>
            <span className="text-border" aria-hidden>
              ·
            </span>
            <Suspense fallback={<span>Bengaluru dealerships</span>}>
              <DealerScope />
            </Suspense>
          </p>
          <div className="flex items-center justify-between gap-3 md:justify-end">
            <Suspense fallback={null}>
              <RoleSwitcher />
            </Suspense>
            <Badge
              variant="outline"
              className="border-border bg-muted/50 font-normal text-muted-foreground"
            >
              Demo data
            </Badge>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 outline-none md:px-8 md:py-8"
        >
          <Suspense fallback={null}>
            <RouteGuard>{children}</RouteGuard>
          </Suspense>
        </main>

        <footer className="border-t border-border bg-card px-4 py-3 text-center text-xs text-muted-foreground md:hidden">
          Case-study prototype. All data is sample data.
        </footer>

        <MobileBottomNav />
      </div>
    </div>
  );
}
