import type { Member } from "@/lib/contracts/types";
import { cn } from "./cn";

const BG: Record<string, string> = {
  leaf: "bg-member-leaf",
  sun: "bg-member-sun",
  sky: "bg-member-sky",
  berry: "bg-member-berry",
  coral: "bg-member-coral",
  plum: "bg-member-plum",
};
export const MEMBER_COLORS = Object.keys(BG);
export const AVATARS = ["🦊", "🐼", "🐥", "🐯", "🐸", "🦉", "🐙", "🦄", "🐢", "🌻", "🌳", "🍀"];

const SIZE = { sm: "size-8 text-base", md: "size-11 text-2xl", lg: "size-16 text-4xl", xl: "size-24 text-6xl" };

export function Avatar({
  member,
  size = "md",
  className,
}: {
  member: Pick<Member, "avatar" | "color" | "name">;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={member.name}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-canvas", BG[member.color] ?? "bg-member-leaf", SIZE[size], className)}
    >
      <span aria-hidden>{member.avatar}</span>
    </span>
  );
}

/** Border/fill colour class for a member (planner columns, etc.). */
export function memberBg(color: string): string {
  return BG[color] ?? "bg-member-leaf";
}
