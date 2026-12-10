import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Default surface/border are applied only when the caller does not pass its own
 * background or border colour (there is no tailwind-merge, so conflicting
 * utilities would otherwise be resolved by stylesheet order, not by intent).
 */
export function Card({ className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  const hasBg = /(^|\s)bg-/.test(className);
  const hasBorderColor = /(^|\s)border-(?!0\b)[a-z]/.test(className);
  return (
    <div
      className={cn("rounded-card border p-4 shadow-card sm:p-5", !hasBg && "bg-surface", !hasBorderColor && "border-line", className)}
      {...rest}
    />
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-forest-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold text-forest-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}
