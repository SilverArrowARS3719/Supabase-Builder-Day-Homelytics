import type { Role } from "@/lib/contracts/types";

/**
 * Navigation is organised into a few SECTIONS (bottom tabs on phones, grouped
 * sidebar on desktop). Each section has sub-tabs, so every screen built by the
 * three workstreams stays reachable in at most two taps.
 */
export interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Show a pending-count badge from usePendingCounts(). */
  badge?: "review" | "rewards" | "requests";
}

export interface NavSection {
  id: string;
  label: string;
  icon: string;
  /** Where the bottom tab goes (first sub-tab). */
  href: string;
  /** One-line description shown under the section tabs on larger screens. */
  hint: string;
  items: NavItem[];
}

export const PARENT_SECTIONS: NavSection[] = [
  {
    id: "home", label: "Home", icon: "🏡", href: "/parent", hint: "What needs you today, and what's been happening.",
    items: [
      { href: "/parent", label: "Today", icon: "☀️" },
      { href: "/timeline", label: "Activity", icon: "🕒" },
    ],
  },
  {
    id: "chores", label: "Chores", icon: "🧹", href: "/parent/planner", hint: "Plan the week, manage chores and review finished work.",
    items: [
      { href: "/parent/planner", label: "Planner", icon: "🗓️" },
      { href: "/parent/review", label: "Review", icon: "✅", badge: "review" },
      { href: "/parent/chores", label: "Chore list", icon: "🧹" },
    ],
  },
  {
    id: "rewards", label: "Rewards", icon: "🎁", href: "/parent/rewards", hint: "Goals, requests, points and bonus challenges.",
    items: [
      { href: "/parent/rewards", label: "Rewards", icon: "🎁", badge: "rewards" },
      { href: "/parent/requests", label: "Extra chores", icon: "🙋", badge: "requests" },
      { href: "/parent/points", label: "Points", icon: "⭐" },
      { href: "/challenges", label: "Challenges", icon: "🏆" },
    ],
  },
  {
    id: "family", label: "Family", icon: "👨‍👩‍👧", href: "/parent/family", hint: "Everyone at home, and the garden you grow together.",
    items: [
      { href: "/parent/family", label: "Members", icon: "👨‍👩‍👧" },
      { href: "/garden", label: "Garden", icon: "🌱" },
    ],
  },
  {
    id: "settings", label: "Settings", icon: "⚙️", href: "/parent/settings", hint: "Household details and the rules your family follows.",
    items: [
      { href: "/parent/settings", label: "Household", icon: "🏠" },
      { href: "/parent/settings/rules", label: "Rules", icon: "📋" },
    ],
  },
];

export const CHILD_SECTIONS: NavSection[] = [
  {
    id: "today", label: "Today", icon: "🏡", href: "/child", hint: "Your chores and what's happening at home.",
    items: [
      { href: "/child", label: "My day", icon: "☀️" },
      { href: "/timeline", label: "Activity", icon: "🕒" },
    ],
  },
  {
    id: "rewards", label: "Rewards", icon: "🎁", href: "/child/rewards", hint: "Goals, points and ways to earn more.",
    items: [
      { href: "/child/rewards", label: "Rewards", icon: "🎁" },
      { href: "/child/points", label: "My points", icon: "⭐" },
      { href: "/child/extra", label: "Extra chores", icon: "🙋" },
    ],
  },
  {
    id: "play", label: "Play", icon: "🌱", href: "/garden", hint: "Grow the family garden and hang out with your companion.",
    items: [
      { href: "/garden", label: "Garden", icon: "🌱" },
      { href: "/companion", label: "Companion", icon: "🐾" },
      { href: "/challenges", label: "Challenges", icon: "🏆" },
    ],
  },
  {
    id: "me", label: "Me", icon: "🙂", href: "/child/profile", hint: "Your profile.",
    items: [{ href: "/child/profile", label: "Me", icon: "🙂" }],
  },
];

export function sectionsFor(role: Role): NavSection[] {
  return role === "parent" ? PARENT_SECTIONS : CHILD_SECTIONS;
}

/** Longest-prefix match so /parent/settings/rules lights "Rules", not "Household". */
export function activeItem(role: Role, pathname: string): { section: NavSection; item: NavItem } | null {
  let best: { section: NavSection; item: NavItem } | null = null;
  for (const section of sectionsFor(role)) {
    for (const item of section.items) {
      const root = item.href === "/parent" || item.href === "/child";
      const hit = root ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (hit && (!best || item.href.length > best.item.href.length)) best = { section, item };
    }
  }
  return best;
}

/** Back-compat: flat list of every screen for a role. */
export function navFor(role: Role): NavItem[] {
  return sectionsFor(role).flatMap((s) => s.items);
}
