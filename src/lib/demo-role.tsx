"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import type { UserRole } from "@/types/domain";

type DemoRoleContextValue = {
  role: UserRole;
  setRole: (role: UserRole) => void;
};

const DemoRoleContext = createContext<DemoRoleContextValue | null>(null);

export function DemoRoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>("dealer_admin");
  return (
    <DemoRoleContext.Provider value={{ role, setRole }}>
      {children}
    </DemoRoleContext.Provider>
  );
}

export function useDemoRole(): DemoRoleContextValue {
  const ctx = useContext(DemoRoleContext);
  if (!ctx) {
    throw new Error("useDemoRole must be used inside DemoRoleProvider");
  }
  return ctx;
}
