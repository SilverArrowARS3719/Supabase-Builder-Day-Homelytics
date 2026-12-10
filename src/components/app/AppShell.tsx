"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Member } from "@/lib/contracts/types";
import { useSession } from "@/lib/session/session";
import { Avatar, Badge, Modal, cn } from "@/components/ui";
import { DemoBanner } from "./DemoBanner";
import { Logo } from "./Logo";
import { mobilePrimary, navFor, type NavItem } from "./nav";
import { usePendingCounts } from "./usePendingCounts";

function isActive(pathname: string, href: string, hrefs: string[]) {
  if (href === "/parent" || href === "/child") return pathname === href;
  const matches = pathname === href || pathname.startsWith(`${href}/`);
  if (!matches) return false;
  // /parent/settings must not stay lit while /parent/settings/rules is open.
  return !hrefs.some(
    (other) =>
      other !== href &&
      other.length > href.length &&
      other.startsWith(href) &&
      (pathname === other || pathname.startsWith(`${other}/`)),
  );
}

function CountBadge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-gold-500 px-1.5 text-xs font-bold text-indigo-900" aria-label={`${n} waiting`}>
      {n}
    </span>
  );
}

export function AppShell({ member, children }: { member: Member; children: ReactNode }) {
  const pathname = usePathname();
  const { signOut } = useSession();
  const counts = usePendingCounts();
  const [more, setMore] = useState(false);
  const [menu, setMenu] = useState(false);
  const profileHref = member.role === "parent" ? `/parent/family/${member.id}` : "/child/profile";

  const items = navFor(member.role);
  const hrefs = items.map((i) => i.href);
  const primary = mobilePrimary(member.role);
  const bottom = items.filter((i) => primary.includes(i.href));
  const overflow = items.filter((i) => !primary.includes(i.href));
  const countFor = (i: NavItem) => (member.role === "parent" && i.badge ? counts[i.badge] : 0);
  const moreActive = overflow.some((i) => isActive(pathname, i.href, hrefs));

  return (
    <div className="min-h-dvh md:flex">
      {/* desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-indigo-950/60 backdrop-blur p-4 md:sticky md:top-0 md:flex md:h-dvh">
        <Link href={member.role === "parent" ? "/parent" : "/child"} aria-label="Homelytics home" className="mb-5 block px-1">
          <Logo className="w-44" priority />
        </Link>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {items.map((i) => {
            const active = isActive(pathname, i.href, hrefs);
            return (
              <Link
                key={i.href}
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-control px-3 font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-snap active:scale-[0.98]",
                  active ? "bg-indigo-600 text-celadon-50 shadow-[inset_3px_0_0_var(--color-gold-500)]" : "text-ink-soft hover:bg-indigo-700 hover:text-celadon-50",
                )}
              >
                <span aria-hidden className="text-lg">{i.icon}</span>
                {i.label}
                <CountBadge n={countFor(i)} />
              </Link>
            );
          })}
        </nav>
        <Link href={profileHref} aria-label={`Your profile, ${member.name}`} className="lift mt-3 flex items-center gap-3 rounded-card border border-line bg-raised p-3">
          <Avatar member={member} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-heading">{member.name}</p>
            <Badge tone={member.role === "parent" ? "brand" : "sun"}>{member.role === "parent" ? "Parent" : `Child${member.age ? ` · ${member.age}` : ""}`}</Badge>
          </div>
        </Link>
        <button type="button" onClick={signOut} className="mt-2 min-h-10 rounded-control px-3 text-left text-sm font-semibold text-ink-soft transition-colors hover:bg-indigo-700 hover:text-heading">
          ↺ Switch profile
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner />
        {/* mobile top bar */}
        <header className="sticky top-[var(--sat)] z-30 flex items-center justify-between border-b border-line bg-canvas/85 px-4 py-2 backdrop-blur-md md:hidden">
          <Link href={member.role === "parent" ? "/parent" : "/child"} aria-label="Homelytics home">
            <Logo className="w-28" />
          </Link>
          <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" className="flex min-h-11 items-center gap-2 rounded-full bg-raised py-1 pl-1 pr-3 text-sm font-semibold text-heading shadow-card transition-transform duration-150 ease-snap active:scale-95" aria-label={`Signed in as ${member.name}. Profile menu`}>
            <Avatar member={member} size="sm" />
            {member.name}
          </button>
        </header>

        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-[calc(7rem+var(--sab))] pt-5 sm:px-6 md:pb-10 md:pt-8">{children}</main>

        {/* mobile bottom bar */}
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-indigo-950/90 pb-[var(--sab)] backdrop-blur md:hidden" style={{ gridTemplateColumns: `repeat(${bottom.length + (overflow.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {bottom.map((i) => {
            const active = isActive(pathname, i.href, hrefs);
            const n = countFor(i);
            return (
              <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold", active ? "text-forest-900" : "text-ink-muted")}>
                <span aria-hidden className={cn("rounded-full px-3 py-0.5 text-lg", active && "bg-sun-100")}>{i.icon}</span>
                {i.short ?? i.label}
                {n > 0 && <span className="absolute right-[22%] top-1 rounded-full bg-gold-500 px-1.5 text-[0.65rem] font-bold text-indigo-900" aria-label={`${n} waiting`}>{n}</span>}
              </Link>
            );
          })}
          {overflow.length > 0 && (
            <button type="button" onClick={() => setMore(true)} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold", moreActive ? "text-forest-900" : "text-ink-muted")}>
              <span aria-hidden className={cn("rounded-full px-3 py-0.5 text-lg", moreActive && "bg-sun-100")}>⋯</span>
              More
            </button>
          )}
        </nav>
      </div>

      <Modal open={menu} onClose={() => setMenu(false)} title={member.name}>
        <div className="flex flex-col gap-2">
          <Link href={profileHref} onClick={() => setMenu(false)} className="flex min-h-12 items-center gap-3 rounded-control px-3 font-semibold text-heading hover:bg-indigo-700"><Avatar member={member} size="sm" />My profile</Link>
          <button type="button" onClick={() => { setMenu(false); signOut(); }} className="flex min-h-12 items-center gap-3 rounded-control px-3 text-left font-semibold text-heading hover:bg-indigo-700"><span aria-hidden className="text-lg">↺</span>Switch profile</button>
        </div>
      </Modal>
      <Modal open={more} onClose={() => setMore(false)} title="More">
        <ul className="flex flex-col gap-1">
          {overflow.map((i) => (
            <li key={i.href}>
              <Link href={i.href} onClick={() => setMore(false)} className="flex min-h-12 items-center gap-3 rounded-control px-3 font-semibold text-forest-900 hover:bg-forest-100">
                <span aria-hidden className="text-lg">{i.icon}</span>
                {i.label}
                <CountBadge n={countFor(i)} />
              </Link>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
