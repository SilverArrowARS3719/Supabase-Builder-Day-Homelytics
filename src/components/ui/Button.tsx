import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";
import { cn } from "./cn";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-gold-500 text-indigo-900 hover:bg-gold-400 active:bg-gold-600 shadow-[0_6px_18px_rgb(242_181_58/0.22)]",
  accent: "bg-gold-500 text-indigo-900 hover:bg-gold-400 active:bg-gold-600 shadow-[0_6px_18px_rgb(242_181_58/0.22)]",
  secondary: "bg-raised text-celadon-100 border border-line hover:border-celadon-600 hover:bg-indigo-600 active:bg-indigo-600",
  ghost: "bg-transparent text-celadon-300 hover:bg-indigo-700 hover:text-celadon-50",
  danger: "bg-danger-soft text-danger hover:bg-[rgb(245_120_105/0.25)]",
};
const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-11 px-4 text-[0.95rem]",
  lg: "min-h-12 px-6 text-base",
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-semibold select-none transition-[transform,background-color,border-color,box-shadow,color] duration-150 ease-snap active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(base, variants[variant], sizes[size], className)}
      {...rest}
    >
      {loading && (
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
      )}
      {children}
    </button>
  );
});

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn(base, variants[variant], sizes[size], className)}>
      {children}
    </Link>
  );
}
