"use client";

import { useState, type ReactNode } from "react";
import { RepositoryProvider } from "@/lib/data/provider";
import { DemoRepository } from "@/lib/data/demo/demo-repository";
import type { HomelyticsRepository } from "@/lib/data/repository";
import { SessionProvider } from "@/lib/session/session";
import { AuthProvider } from "@/lib/session/auth";
import { ToastProvider } from "@/components/ui";

/**
 * App-wide providers. INTEGRATION POINT: `createRepository()` is the one place
 * that decides which HomelyticsRepository the app uses. Today = DemoRepository
 * (in-memory + localStorage, DEMO MODE). Cursor's Supabase repository replaces it here.
 */
function createRepository(): HomelyticsRepository {
  return new DemoRepository();
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [repository] = useState(createRepository);
  return (
    <RepositoryProvider repository={repository}>
      <AuthProvider>
        <SessionProvider>
          <ToastProvider>{children}</ToastProvider>
        </SessionProvider>
      </AuthProvider>
    </RepositoryProvider>
  );
}
