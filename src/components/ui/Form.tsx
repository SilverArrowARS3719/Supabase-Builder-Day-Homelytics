"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

const control =
  "w-full min-h-11 rounded-control border border-line bg-raised px-3.5 py-2 text-base sm:text-[0.95rem] text-ink placeholder:text-ink-muted/70 focus:border-gold-500/70 focus:outline-none focus:ring-2 focus:ring-gold-500/30 disabled:bg-surface disabled:text-ink-muted";

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  className,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-forest-900">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-ink-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string | null;
}
export function TextField({ label, hint, error, className, id, ...rest }: TextFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} className={className}>
      <input id={fid} aria-invalid={!!error || undefined} className={control} {...rest} />
    </Field>
  );
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string | null;
}
export function TextArea({ label, hint, error, className, id, rows = 3, ...rest }: TextAreaProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} className={className}>
      <textarea id={fid} rows={rows} aria-invalid={!!error || undefined} className={cn(control, "resize-y")} {...rest} />
    </Field>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string | null;
}
export function Select({ label, hint, error, className, id, children, ...rest }: SelectProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} className={className}>
      <select id={fid} aria-invalid={!!error || undefined} className={control} {...rest}>
        {children}
      </select>
    </Field>
  );
}

export function Checkbox({
  label,
  description,
  checked,
  onChange,
  disabled,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-control px-1 py-2", disabled && "cursor-not-allowed opacity-60", className)}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 transition-[background-color,border-color,transform] duration-150 ease-snap peer-active:scale-90 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-indigo-900",
          checked ? "border-gold-500 bg-gold-500" : "border-celadon-600 bg-raised",
        )}
      >
        {checked && (
          <svg viewBox="0 0 20 20" className="size-4 animate-tick text-indigo-900" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10.5l4 4 8-9" />
          </svg>
        )}
      </span>
      <span className="min-w-0">
        <span className="block font-medium text-ink">{label}</span>
        {description && <span className="block text-sm text-ink-muted">{description}</span>}
      </span>
    </label>
  );
}

/** Accessible on/off switch (role="switch"). */
export function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block font-medium text-ink">{label}</span>
        {description && <span className="block text-sm text-ink-muted">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ease-snap disabled:opacity-50",
          checked ? "bg-gold-500" : "bg-indigo-500",
        )}
      >
        <span className={cn("absolute top-0.5 size-6 rounded-full bg-celadon-50 shadow transition-[left] duration-200 ease-snap", checked ? "left-[1.375rem]" : "left-0.5")} />
        <span className="sr-only">{checked ? "On" : "Off"}</span>
      </button>
    </div>
  );
}

/** Read-only tick (same look as <Checkbox>): gold when met, hollow when not. */
export function TickBox({ checked, label }: { checked: boolean; label?: string }) {
  return (
    <span
      role="img"
      aria-label={label ?? (checked ? "Done" : "Not ticked")}
      className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2", checked ? "border-gold-500 bg-gold-500" : "border-celadon-600 bg-raised")}
    >
      {checked && (
        <svg aria-hidden viewBox="0 0 20 20" className="size-3.5 text-indigo-900" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 10.5l4 4 8-9" />
        </svg>
      )}
    </span>
  );
}
