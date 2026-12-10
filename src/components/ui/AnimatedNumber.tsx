"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counts up/down to `value` (ease-out, ~600ms) so balance changes feel earned.
 * First paint shows the real value immediately (no count from zero on load);
 * respects prefers-reduced-motion.
 */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    const dur = reduce ? 1 : Math.min(900, 350 + Math.abs(value - start) * 8);
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(start + (value - start) * eased);
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={className} aria-label={String(value)}>
      <span aria-hidden className="tabular-nums">{shown}</span>
    </span>
  );
}
