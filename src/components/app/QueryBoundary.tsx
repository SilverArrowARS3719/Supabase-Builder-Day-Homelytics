"use client";

import type { ReactNode } from "react";
import type { QueryState } from "@/lib/data/hooks";
import { ErrorState, PageSkeleton } from "@/components/ui";

/** Renders the shared loading / error states for a useQuery result. */
export function QueryBoundary<T>({
  query,
  children,
  rows,
}: {
  query: QueryState<T> & { refetch: () => void };
  children: (data: T) => ReactNode;
  rows?: number;
}) {
  if (query.status === "loading") return <PageSkeleton rows={rows} />;
  if (query.status === "error") return <ErrorState error={query.error} onRetry={query.refetch} />;
  return <>{children(query.data)}</>;
}
