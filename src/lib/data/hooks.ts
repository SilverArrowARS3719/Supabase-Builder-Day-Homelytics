"use client";

import { useCallback, useEffect, useState } from "react";
import { isHomelyticsError } from "../contracts/errors";
import type { HomelyticsRepository } from "./repository";
import { useRepository } from "./provider";

export type QueryState<T> =
  | { status: "loading" }
  | { status: "error"; error: Error }
  | { status: "ready"; data: T };

/**
 * Loads data from the repository and refetches whenever any data changes
 * (repo.subscribe). Keeps showing the previous data while refetching, so
 * screens don't flash skeletons after every action.
 *
 * `deps` are the values the fetcher closes over (ids, filters).
 */
export function useQuery<T>(
  fetcher: (repo: HomelyticsRepository) => Promise<T>,
  deps: ReadonlyArray<unknown> = [],
): QueryState<T> & { refetch: () => void } {
  const repo = useRepository();
  const [state, setState] = useState<QueryState<T>>({ status: "loading" });
  const [tick, setTick] = useState(0);

  useEffect(() => repo.subscribe(() => setTick((t) => t + 1)), [repo]);

  useEffect(() => {
    let cancelled = false;
    fetcher(repo).then(
      (data) => {
        if (!cancelled) setState({ status: "ready", data });
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: "error", error: error instanceof Error ? error : new Error(String(error)) });
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, tick, ...deps]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, refetch } as QueryState<T> & { refetch: () => void };
}

/** Friendly message for any thrown error (domain errors carry kind copy already). */
export function errorMessage(e: unknown): string {
  if (isHomelyticsError(e)) return e.message;
  if (e instanceof Error) return e.message;
  return "Something went wrong. Please try again.";
}
