"use client";

import { Suspense, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { NavLinks } from "./nav-links";

const TOP_REVEAL_OFFSET = 48;
const HIDE_AFTER_OFFSET = 72;
const SCROLL_DELTA_THRESHOLD = 12;

export function MobileBottomNav() {
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const updateVisibility = () => {
      ticking.current = false;
      const currentY = window.scrollY;

      if (currentY <= TOP_REVEAL_OFFSET) {
        setHidden(false);
        lastScrollY.current = currentY;
        return;
      }

      const delta = currentY - lastScrollY.current;
      if (Math.abs(delta) < SCROLL_DELTA_THRESHOLD) {
        return;
      }

      if (delta > 0 && currentY > HIDE_AFTER_OFFSET) {
        setHidden(true);
      } else if (delta < 0) {
        setHidden(false);
      }

      lastScrollY.current = currentY;
    };

    const onScroll = () => {
      if (!ticking.current) {
        ticking.current = true;
        window.requestAnimationFrame(updateVisibility);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      aria-label="Main"
      onFocusCapture={() => setHidden(false)}
      onClickCapture={() => setHidden(false)}
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t border-sidebar-border bg-sidebar px-1 pt-1 pb-[env(safe-area-inset-bottom)] text-sidebar-foreground shadow-[0_-2px_10px_0_rgb(0_0_0/0.18)] transition-transform duration-200 ease-out motion-reduce:transition-none md:hidden",
        hidden ? "translate-y-full" : "translate-y-0",
      )}
    >
      <Suspense fallback={null}>
        <NavLinks orientation="bottom" />
      </Suspense>
    </nav>
  );
}
