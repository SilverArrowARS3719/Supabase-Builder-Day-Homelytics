"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Member } from "@/lib/contracts/types";
import { useAuth } from "@/lib/session/auth";
import { useSession } from "@/lib/session/session";
import { Avatar, Badge, Modal, cn } from "@/components/ui";
import { DemoBanner } from "./DemoBanner";
import { Logo } from "./Logo";
import { activeItem, sectionsFor, type NavItem, type NavSection } from "./nav";
import { usePendingCounts } from "./usePendingCounts";

function CountBadge({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={cn("inline-flex min-w-5 items-center justify-center rounded-full bg-gold-500 px-1.5 text-xs font-bold text-indigo-900", className)} aria-label={`${n} waiting`}>
      {n}
    </span>
  );
}

export function AppShell({ member, children }: { member: Member; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useSession();
  const { logOut } = useAuth();
  const counts = usePendingCounts();
  const [menu, setMenu] = useState(false);
  const profileHref = member.role === "parent" ? `/parent/family/${member.id}` : "/child/profile";
  const homeHref = member.role === "parent" ? "/parent" : "/child";

  const sections = sectionsFor(member.role);
  const active = activeItem(member.role, pathname);
  const itemCount = (i: NavItem) => (member.role === "parent" && i.badge ? counts[i.badge] : 0);
  const sectionCount = (s: NavSection) => s.items.reduce((n, i) => n + itemCount(i), 0);
  const switchProfile = () => { signOut(); router.push("/profiles"); };

  return (
    <div className="min-h-dvh md:flex">
      {/* ---------- desktop sidebar: sections with their screens ---------- */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-line bg-indigo-950/60 p-5 backdrop-blur md:sticky md:top-0 md:flex md:h-dvh">
        <Link href={homeHref} aria-label="Homelytics home" className="mb-6 block px-1">
          <Logo className="w-44" priority />
        </Link>
        <nav aria-label="Main" className="-mx-1 flex flex-1 flex-col gap-5 overflow-y-auto px-1">
          {sections.map((s) => (
            <div key={s.id}>
              <p className="mb-1.5 flex items-center gap-2 px-3 text-xs font-bold uppercase tracking-wider text-ink-muted">
                <span aria-hidden>{s.icon}</span>{s.label}
              </p>
              <ul className="flex flex-col gap-0.5">
                {s.items.map((i) => {
                  const on = active?.item.href === i.href;
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                          "flex min-h-10 items-center gap-3 rounded-control px-3 text-[0.95rem] font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-snap active:scale-[0.98]",
                          on ? "bg-indigo-600 text-celadon-50 shadow-[inset_3px_0_0_var(--color-gold-500)]" : "text-ink-soft hover:bg-indigo-700 hover:text-celadon-50",
                        )}
                      >
                        <span aria-hidden className="text-base">{i.icon}</span>
                        {i.label}
                        <CountBadge n={itemCount(i)} className="ml-auto" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <Link href={profileHref} aria-label={`Your profile, ${member.name}`} className="lift mt-4 flex items-center gap-3 rounded-card border border-line bg-raised p-3">
          <Avatar member={member} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-heading">{member.name}</p>
            <Badge tone={member.role === "parent" ? "brand" : "sun"}>{member.role === "parent" ? "Parent" : `Child${member.age ? ` · ${member.age}` : ""}`}</Badge>
          </div>
        </Link>
        <button type="button" onClick={switchProfile} className="mt-2 min-h-10 rounded-control px-3 text-left text-sm font-semibold text-ink-soft transition-colors hover:bg-indigo-700 hover:text-heading">
          ↺ Switch profile
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner />
        {/* ---------- mobile top bar ---------- */}
        <header className="sticky top-[var(--sat)] z-30 flex items-center justify-between border-b border-line bg-canvas/85 px-5 py-2.5 backdrop-blur-md md:hidden">
          <Link href={homeHref} aria-label="Homelytics home">
            <Logo className="w-28" />
          </Link>
          <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" className="flex min-h-11 items-center gap-2 rounded-full bg-raised py-1 pl-1 pr-3 text-sm font-semibold text-heading shadow-card transition-transform duration-150 ease-snap active:scale-95" aria-label={`Signed in as ${member.name}. Profile menu`}>
            <Avatar member={member} size="sm" />
            {member.name}
          </button>
        </header>

        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 pb-[calc(7.5rem+var(--sab))] pt-6 sm:px-8 md:pb-12 md:pt-10">
          {/* sub-tabs of the current section (kept out of the page-enter animation so they feel anchored) */}
          {active && active.section.items.length > 1 && (
            <nav aria-label={`${active.section.label} sections`} className="section-tabs -mx-5 mb-6 overflow-x-auto px-5 sm:mx-0 sm:px-0">
              <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
                {active.section.items.map((i) => {
                  const on = active.item.href === i.href;
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                          "flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-snap active:scale-95",
                          on ? "border-gold-500 bg-gold-500 text-indigo-900" : "border-line bg-raised text-ink-soft hover:border-celadon-600 hover:text-heading",
                        )}
                      >
                        <span aria-hidden>{i.icon}</span>
                        {i.label}
                        <CountBadge n={itemCount(i)} className={on ? "bg-indigo-900 text-gold-400" : ""} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
          {children}
        </main>

        {/* ---------- mobile bottom tab bar: one tab per section ---------- */}
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-indigo-950/92 pb-[var(--sab)] backdrop-blur-lg md:hidden" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
          {sections.map((s) => {
            const on = active?.section.id === s.id;
            const n = sectionCount(s);
            return (
              <Link key={s.id} href={s.href} aria-current={on ? "page" : undefined} className={cn("relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold transition-colors", on ? "text-heading" : "text-ink-muted")}>
                <span aria-hidden className={cn("rounded-full px-4 py-1 text-lg transition-[background-color,transform] duration-200 ease-snap", on ? "scale-105 bg-gold-soft" : "")}>{s.icon}</span>
                {s.label}
                {n > 0 && <span className="absolute right-[calc(50%-1.6rem)] top-1.5 min-w-4 rounded-full bg-gold-500 px-1 text-center text-[0.65rem] font-bold text-indigo-900" aria-label={`${n} waiting`}>{n}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <Modal open={menu} onClose={() => setMenu(false)} title={member.name}>
        <div className="flex flex-col gap-2">
          <Link href={profileHref} onClick={() => setMenu(false)} className="flex min-h-12 items-center gap-3 rounded-control px-3 font-semibold text-heading hover:bg-indigo-700"><Avatar member={member} size="sm" />My profile</Link>
          <button type="button" onClick={() => { setMenu(false); switchProfile(); }} className="flex min-h-12 items-center gap-3 rounded-control px-3 text-left font-semibold text-heading hover:bg-indigo-700"><span aria-hidden className="text-lg">↺</span>Switch profile</button>
          {member.role === "parent" && (
            <button type="button" onClick={async () => { setMenu(false); await logOut(); router.push("/"); }} className="flex min-h-12 items-center gap-3 rounded-control px-3 text-left font-semibold text-ink-soft hover:bg-indigo-700"><span aria-hidden className="text-lg">⎋</span>Log out</button>
          )}
        </div>
      </Modal>
    </div>
  );
}
