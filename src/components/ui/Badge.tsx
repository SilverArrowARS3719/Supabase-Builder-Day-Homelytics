import type { ReactNode } from "react";
import { cn } from "./cn";

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "brand" | "sun";

const tones: Record<Tone, string> = {
  neutral: "bg-raised text-ink-soft",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  brand: "bg-indigo-600 text-celadon-100",
  sun: "bg-gold-soft text-gold-400 ring-1 ring-inset ring-gold-500/30",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}

/** Clear, kind status labels. Never alarming for a child. */
const STATUS: Record<string, { label: string; tone: Tone }> = {
  assigned: { label: "To do", tone: "info" },
  submitted: { label: "Waiting for review", tone: "warning" },
  redo: { label: "Try again", tone: "sun" },
  awarded: { label: "Points awarded", tone: "success" },
  withheld: { label: "Points withheld", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  pending: { label: "Waiting", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  rejected: { label: "Not this time", tone: "danger" },
  approved: { label: "Approved", tone: "success" },
  requested: { label: "Requested", tone: "warning" },
  fulfilled: { label: "Fulfilled", tone: "success" },
  open: { label: "Open", tone: "warning" },
  maintained: { label: "Decision kept", tone: "neutral" },
  active: { label: "Active", tone: "success" },
  paused: { label: "Paused", tone: "warning" },
  ended: { label: "Ended", tone: "neutral" },
};

export function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: "neutral" as Tone };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function PointsChip({ points, signed, className }: { points: number; signed?: boolean; className?: string }) {
  const text = signed && points > 0 ? `+${points}` : String(points);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-0.5 text-sm font-bold text-gold-400 ring-1 ring-inset ring-gold-500/30 tabular-nums",
        signed && points < 0 && "bg-raised text-ink-soft",
        className,
      )}
      aria-label={`${text} points`}
    >
      <span aria-hidden>⭐</span>
      {text}
    </span>
  );
}
