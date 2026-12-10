"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { HomelyticsRepository } from "./repository";

/**
 * Injects the active HomelyticsRepository. The app root decides which
 * implementation to mount (demo today; Cursor's Supabase repository at
 * integration). Screens only ever call `useRepository()`.
 */
const RepositoryContext = createContext<HomelyticsRepository | null>(null);

export function RepositoryProvider({
  repository,
  children,
}: {
  repository: HomelyticsRepository;
  children: ReactNode;
}) {
  return <RepositoryContext.Provider value={repository}>{children}</RepositoryContext.Provider>;
}

export function useRepository(): HomelyticsRepository {
  const repo = useContext(RepositoryContext);
  if (!repo) throw new Error("useRepository must be used inside <RepositoryProvider>");
  return repo;
}
