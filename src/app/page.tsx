"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useRepository } from "@/lib/data/provider";
import { isDemoRepository } from "@/lib/data/demo/demo-repository";
import { useAuth } from "@/lib/session/auth";
import { LinkButton } from "@/components/ui";
import { InstallHint } from "@/components/app/InstallHint";
import { Logo } from "@/components/app/Logo";

const VALUES = [
  { icon: "⚖️", title: "Fair by effort", text: "Chores are shared by how much work they take, not just how many. Everyone pulls their weight." },
  { icon: "✅", title: "Clear “done well”", text: "Every chore has a simple checklist, so kids know exactly what good looks like." },
  { icon: "🎯", title: "Rewards that motivate", text: "Points add up to goals your kids choose and you approve. No shaming, ever." },
];

const HOW = [
  ["1", "Set up your family", "Add grown-ups and kids in a minute."],
  ["2", "Plan the week", "Auto-plan shares chores fairly; tweak anything."],
  ["3", "Celebrate the effort", "Review, give kind feedback, and watch goals grow."],
];

/** First screen of the app: what Homelytics is, then sign up / log in. */
export default function Hero() {
  const router = useRouter();
  const { account, ready, startDemo } = useAuth();
  const repo = useRepository();

  // Signed-in account: skip the hero.
  useEffect(() => {
    if (!ready || !account) return;
    router.replace("/profiles");
  }, [ready, account, router]);

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -left-32 top-24 size-96 rounded-full bg-celadon-500/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-10 size-96 rounded-full bg-gold-500/10 blur-3xl" />
      <main id="main" className="relative mx-auto flex min-h-dvh max-w-5xl flex-col px-6 pb-[calc(2.5rem+var(--sab))] pt-10 sm:px-10">
        <header className="flex items-center justify-between">
          <Logo className="w-36 sm:w-44" priority />
          <Link href="/auth?mode=login" className="rounded-full px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-indigo-700 hover:text-heading">Log in</Link>
        </header>

        <section className="flex flex-1 flex-col justify-center py-12 sm:py-16">
          <p className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-gold-500/40 bg-gold-faint px-3.5 py-1.5 text-sm font-semibold text-gold-400">
            <span aria-hidden>✨</span> The family chore app that feels fair
          </p>
          <h1 className="max-w-3xl text-[2.6rem] font-extrabold leading-[1.05] sm:text-6xl">
            Share the work.<br />
            <span className="text-gold-500">Celebrate the effort.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
            Homelytics helps families split chores fairly, set clear expectations, and turn everyday help into goals kids are proud of.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <LinkButton href="/auth?mode=signup" size="lg" className="sm:min-w-48">Get started, it&apos;s free</LinkButton>
            <LinkButton href="/auth?mode=login" size="lg" variant="secondary" className="sm:min-w-40">I have an account</LinkButton>
          </div>
          <button
            type="button"
            onClick={() => { if (isDemoRepository(repo)) repo.reset(); startDemo(); router.push("/profiles"); }}
            className="mt-4 w-fit text-sm font-semibold text-celadon-300 underline decoration-celadon-600 underline-offset-4 transition-colors hover:text-heading"
          >
            Or explore a sample family first →
          </button>
        </section>

        <section aria-labelledby="why" className="pb-10">
          <h2 id="why" className="sr-only">Why families use Homelytics</h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {VALUES.map((v, i) => (
              <li key={v.title} className="rounded-card border border-line bg-surface/80 p-6 shadow-card" style={{ animationDelay: `${120 + i * 60}ms` }}>
                <span aria-hidden className="text-3xl">{v.icon}</span>
                <h3 className="mt-3 text-lg font-bold">{v.title}</h3>
                <p className="mt-1.5 leading-relaxed text-ink-soft">{v.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how" className="pb-10">
          <h2 id="how" className="mb-5 text-2xl font-extrabold">How it works</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {HOW.map(([n, t, d]) => (
              <li key={n} className="flex gap-4 rounded-card border border-line bg-surface/60 p-5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-500 font-bold text-indigo-900">{n}</span>
                <span><span className="block font-bold text-heading">{t}</span><span className="text-sm text-ink-soft">{d}</span></span>
              </li>
            ))}
          </ol>
        </section>

        <InstallHint />
        <p className="mt-6 text-center text-xs text-ink-muted">Demo build: family data is saved on this device only.</p>
        {!ready && <span className="sr-only">Loading</span>}
      </main>
    </div>
  );
}
