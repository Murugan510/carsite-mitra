"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useDemoRole } from "@/lib/demo-role";
import { cn } from "@/lib/utils";

import { getVisibleNavItems } from "./nav-items";

type Props = {
  orientation: "vertical" | "horizontal" | "bottom";
};

export function NavLinks({ orientation }: Props) {
  const pathname = usePathname();
  const { role } = useDemoRole();
  const items = getVisibleNavItems(role);

  if (orientation === "bottom") {
    return (
      <ul className="grid grid-flow-col auto-cols-fr">
        {items.map(({ href, label, shortLabel, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  // Same look as the desktop sidebar: black bar, lighter tile and a white
                  // indicator (top edge here, left edge there) for the current page.
                  "flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-md px-0.5 py-1.5 text-[11px] leading-tight font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/60 focus-visible:ring-inset",
                  active
                    ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_0_2px_0_var(--sidebar-primary)]"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    active ? "text-sidebar-primary" : "text-sidebar-foreground/60",
                  )}
                  aria-hidden
                />
                <span className="max-w-full truncate">{shortLabel ?? label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul
      className={cn(
        "flex gap-1",
        orientation === "vertical" ? "flex-col" : "flex-row overflow-x-auto pb-0.5",
      )}
    >
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href} className="shrink-0">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                orientation === "horizontal" && "min-h-9 py-1.5",
                orientation === "vertical"
                  ? active
                    ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--sidebar-primary)]"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                  : active
                    ? "bg-accent font-semibold text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  orientation === "vertical"
                    ? active
                      ? "text-sidebar-primary"
                      : "text-sidebar-foreground/60"
                    : active
                      ? "text-primary"
                      : "text-muted-foreground",
                )}
                aria-hidden
              />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
