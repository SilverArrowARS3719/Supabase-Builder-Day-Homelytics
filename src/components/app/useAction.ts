"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "@/lib/data/hooks";
import { useToast } from "@/components/ui";

/**
 * Wraps a mutation: busy flag + a kind error toast + optional success toast.
 * Returns undefined when the action failed (the toast already explained why).
 */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      setBusy(true);
      try {
        const out = await fn();
        if (success) toast.success(success);
        return out;
      } catch (e) {
        toast.error(errorMessage(e));
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  return { run, busy };
}
