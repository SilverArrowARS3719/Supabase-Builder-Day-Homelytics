import { cn } from "./cn";

/** Gentle progress: no red, no countdown pressure. */
export function ProgressBar({
  value,
  max,
  label,
  className,
}: {
  value: number;
  max: number;
  label: string;
  className?: string;
}) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.min(value, max)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={cn("h-3 w-full overflow-hidden rounded-full bg-indigo-600", className)}
    >
      <div className="h-full origin-left animate-grow-x rounded-full bg-gradient-to-r from-celadon-500 to-gold-500 transition-[width] duration-700 ease-snap" style={{ width: `${pct}%` }} />
    </div>
  );
}
