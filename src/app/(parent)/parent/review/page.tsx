"use client";

import Link from "next/link";
import { useQuery } from "@/lib/data/hooks";
import { formatTimestamp } from "@/lib/dates";
import { Avatar, Card, CardHeader, EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";

export default function ReviewPage() {
  const q = useQuery(async (r) => {
    const [completions, appeals, members, chores] = await Promise.all([r.listCompletions(), r.listAppeals(), r.listMembers(), r.listChores({ includeArchived: true })]);
    return { completions, appeals, members, chores };
  });
  return (
    <>
      <PageHeader title="Review" subtitle="Look at finished chores against their quality checklist, then award or withhold points with a clear reason." />
      <QueryBoundary query={q}>
        {({ completions, appeals, members, chores }) => {
          const who = (id: string) => members.find((m) => m.id === id)!;
          const chore = (id: string) => chores.find((c) => c.id === id);
          const waiting = completions.filter((c) => c.status === "submitted");
          const openAppeals = appeals.filter((a) => a.status === "open");
          const decided = completions.filter((c) => c.status !== "submitted").slice(0, 8);
          return (
            <div className="flex flex-col gap-6">
              <section aria-labelledby="waiting">
                <CardHeader title={<span id="waiting">Waiting for review ({waiting.length})</span>} />
                {waiting.length === 0 ? <EmptyState icon="🎉" title="All caught up" description="Nothing is waiting for your review." /> : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {waiting.map((c) => (
                      <li key={c.id}>
                        <Link href={`/parent/review/${c.id}`}>
                          <Card className="flex items-center gap-3 lift">
                            <Avatar member={who(c.submittedById)} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-bold text-forest-900">{chore(c.choreId)?.name}</p>
                              <p className="text-sm text-ink-muted">{who(c.submittedById).name} · {formatTimestamp(c.submittedAt)} · {c.checkedItemIds.length}/{chore(c.choreId)?.checklist.length ?? 0} checks</p>
                            </div>
                            <span className="text-forest-700">Review →</span>
                          </Card>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {openAppeals.length > 0 && (
                <section aria-labelledby="appeals">
                  <CardHeader title={<span id="appeals">Second-look requests ({openAppeals.length})</span>} subtitle="A child has asked you to take another look. Answer kindly and specifically." />
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {openAppeals.map((a) => {
                      const c = completions.find((x) => x.id === a.completionId)!;
                      return (
                        <li key={a.id}>
                          <Link href={`/parent/review/${a.completionId}`}>
                            <Card className="flex items-center gap-3 border-gold-500/40 bg-gold-faint transition hover:shadow-pop">
                              <Avatar member={who(a.requestedById)} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-bold text-forest-900">{chore(c.choreId)?.name}</p>
                                <p className="truncate text-sm text-ink-soft">“{a.message}”</p>
                              </div>
                              <span className="text-forest-700">Open →</span>
                            </Card>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {decided.length > 0 && (
                <section aria-labelledby="decided">
                  <CardHeader title={<span id="decided">Recent decisions</span>} />
                  <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                    {decided.map((c) => (
                      <li key={c.id}>
                        <Link href={`/parent/review/${c.id}`} className="flex items-center gap-3 p-3 hover:bg-forest-50">
                          <Avatar member={who(c.submittedById)} size="sm" />
                          <span className="min-w-0 flex-1 truncate font-semibold">{chore(c.choreId)?.name} <span className="font-normal text-ink-muted">· {who(c.submittedById).name}</span></span>
                          <StatusPill status={c.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
