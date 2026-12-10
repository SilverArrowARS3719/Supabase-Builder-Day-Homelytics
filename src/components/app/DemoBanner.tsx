"use client";

import { useState } from "react";
import { useRepository } from "@/lib/data/provider";
import { isDemoRepository } from "@/lib/data/demo/demo-repository";
import { useSession } from "@/lib/session/session";
import { ConfirmDialog, useToast } from "@/components/ui";

/** Honest labelling: everything runs on mocked, local-only demo data. */
export function DemoBanner() {
  const repo = useRepository();
  const { signOut } = useSession();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  if (!repo.isDemo) return null;
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-sun-500 px-3 py-1.5 text-center text-xs font-semibold text-forest-950">
        <span>
          <span className="font-bold">Demo mode</span>
          <span className="hidden sm:inline">: family data is saved only on this device; profile switching is not secure sign-in.</span>
          <span className="sm:hidden"> · data stays on this device</span>
        </span>
        <button type="button" onClick={() => setConfirm(true)} className="rounded-md px-2 py-0.5 underline underline-offset-2 hover:bg-sun-400">
          Reset demo data
        </button>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Reset demo data?"
        description="This restores the sample family and removes anything you added in this browser."
        confirmLabel="Reset demo"
        tone="danger"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          if (isDemoRepository(repo)) repo.reset();
          signOut();
          setConfirm(false);
          toast.success("Demo reset. Pick a profile to begin.");
        }}
      />
    </>
  );
}
