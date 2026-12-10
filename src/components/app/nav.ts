import type { Role } from "@/lib/contracts/types";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Show a pending-count badge from usePendingCounts(). */
  badge?: "review" | "rewards" | "requests";
  /**
   * Routes owned by other workstreams (Codex: garden, timeline, challenges, rules).
   * Set `enabled: true` when that module's pages exist on the integrated branch.
   * Disabled items are hidden so we never show a button that goes nowhere.
   */
  enabled?: boolean;
  owner?: "codex";
}

export const PARENT_NAV: NavItem[] = [
  { href: "/parent", label: "Home", icon: "🏡" },
  { href: "/parent/planner", label: "Planner", icon: "🗓️" },
  { href: "/parent/chores", label: "Chores", icon: "🧹" },
  { href: "/parent/review", label: "Review", icon: "✅", badge: "review" },
  { href: "/parent/rewards", label: "Rewards", icon: "🎁", badge: "rewards" },
  { href: "/parent/requests", label: "Extra chores", icon: "🙋", badge: "requests" },
  { href: "/parent/points", label: "Points", icon: "⭐" },
  { href: "/parent/family", label: "Family", icon: "👨‍👩‍👧" },
  { href: "/timeline", label: "Timeline", icon: "🕒", owner: "codex", enabled: false },
  { href: "/challenges", label: "Challenges", icon: "🏆", owner: "codex", enabled: false },
  { href: "/garden", label: "Garden", icon: "🌱", owner: "codex", enabled: false },
  { href: "/parent/settings", label: "Settings", icon: "⚙️" },
];

export const CHILD_NAV: NavItem[] = [
  { href: "/child", label: "My day", icon: "🏡" },
  { href: "/child/rewards", label: "Rewards", icon: "🎁" },
  { href: "/child/extra", label: "Extra chores", icon: "🙋" },
  { href: "/child/points", label: "My points", icon: "⭐" },
  { href: "/garden", label: "Garden", icon: "🌱", owner: "codex", enabled: false },
  { href: "/companion", label: "Companion", icon: "🐾", owner: "codex", enabled: false },
  { href: "/challenges", label: "Challenges", icon: "🏆", owner: "codex", enabled: false },
  { href: "/timeline", label: "Timeline", icon: "🕒", owner: "codex", enabled: false },
];

export function navFor(role: Role): NavItem[] {
  return (role === "parent" ? PARENT_NAV : CHILD_NAV).filter((i) => i.owner !== "codex" || i.enabled);
}

/** Which items sit in the mobile bottom bar (rest go under "More"). */
export function mobilePrimary(role: Role): string[] {
  return role === "parent"
    ? ["/parent", "/parent/planner", "/parent/review", "/parent/rewards"]
    : ["/child", "/child/rewards", "/child/extra", "/child/points"];
}
