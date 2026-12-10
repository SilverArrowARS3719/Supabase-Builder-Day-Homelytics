import type { LedgerEvent, Member } from "@/lib/contracts/types";
import { PointsChip } from "@/components/ui";
import { formatTimestamp } from "@/lib/dates";

const ICON: Record<string, string> = {
  points_awarded: "⭐",
  points_withheld: "🤝",
  points_adjusted: "➕",
  points_deducted: "➖",
  points_redeemed: "🎁",
  chore_created: "🧹",
  chore_assigned: "📌",
  chore_submitted: "📨",
  chore_redo_granted: "🔁",
  appeal_submitted: "💬",
  appeal_resolved: "✅",
  reward_requested: "💡",
  reward_accepted: "🎯",
  reward_rejected: "💭",
  redemption_requested: "🛍️",
  redemption_approved: "👍",
  redemption_fulfilled: "🎉",
  redemption_rejected: "💭",
  extra_requested: "🙋",
  extra_approved: "👍",
  extra_rejected: "💭",
  challenge_event: "🏆",
  rule_changed: "📋",
};

/** Auditable history: one row per ledger event, reasons always visible. */
export function LedgerList({ events, members, showMember = true }: { events: LedgerEvent[]; members: Member[]; showMember?: boolean }) {
  const name = (id: string | null) => members.find((m) => m.id === id)?.name ?? (id === "system:auto-approve" ? "Auto-approval" : "");
  return (
    <ul className="flex flex-col gap-3">
      {events.map((e) => (
        <li key={e.id} className="flex gap-3 rounded-card border border-line bg-surface p-4">
          <span aria-hidden className="mt-0.5 text-xl">{ICON[e.type] ?? "•"}</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-heading">{e.summary}</p>
            {e.reason && (
              <p className="mt-2 rounded-control bg-indigo-950/70 px-3 py-2 text-sm text-ink-soft">
                <span className="font-semibold text-ink">Reason: </span>
                {e.reason}
              </p>
            )}
            <p className="mt-2 text-xs text-ink-muted">
              {formatTimestamp(e.createdAt)}
              {e.actorId && name(e.actorId) ? ` · by ${name(e.actorId)}` : ""}
              {showMember && e.memberId && name(e.memberId) ? ` · ${name(e.memberId)}` : ""}
              {e.evidenceRef ? " · evidence attached" : ""}
            </p>
          </div>
          {e.pointsDelta !== 0 && <PointsChip points={e.pointsDelta} signed className="self-start" />}
        </li>
      ))}
    </ul>
  );
}
