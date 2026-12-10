"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import { PageHeader, useToast } from "@/components/ui";
import { ChoreForm } from "@/components/app/ChoreForm";
import { QueryBoundary } from "@/components/app/QueryBoundary";

export default function NewChorePage() {
  const router = useRouter();
  const repo = useRepository();
  const me = useMe();
  const toast = useToast();
  const q = useQuery((r) => r.listMembers());
  return (
    <>
      <PageHeader title="New chore" subtitle="Describe the work, set the quality checks, and choose who it suits." />
      <QueryBoundary query={q}>
        {(members) => (
          <ChoreForm
            kids={members.filter((m) => m.role === "child")}
            submitLabel="Create chore"
            onCancel={() => router.push("/parent/chores")}
            onSubmit={async (v) => {
              const chore = await repo.createChore(v, me.id);
              toast.success("Chore created");
              router.push(`/parent/chores/${chore.id}`);
            }}
          />
        )}
      </QueryBoundary>
    </>
  );
}
