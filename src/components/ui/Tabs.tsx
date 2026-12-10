"use client";

import { cn } from "./cn";

/** Segmented control: used for filters (all / withheld / rewards ...). */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-control bg-raised p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-9 shrink-0 rounded-[0.65rem] px-3.5 text-sm font-semibold transition-[background-color,color,transform] duration-150 ease-snap active:scale-95",
            value === o.value ? "bg-gold-500 text-indigo-900 shadow-sm" : "text-ink-soft hover:text-celadon-50",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
