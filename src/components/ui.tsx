import type { ComponentProps, ReactNode } from "react";
import { ToolIcon } from "./tool-icon";

const buttonStyles = {
  primary:
    "border border-transparent bg-accent text-white hover:bg-accent-hover",
  secondary:
    "border border-line-strong bg-surface text-ink hover:bg-subtle",
  danger: "border border-danger-line bg-surface text-danger hover:bg-danger-soft",
};

const buttonSizes = {
  normal: "px-4 py-2 text-sm",
  large: "px-6 py-3 text-base",
};

export type ButtonSize = keyof typeof buttonSizes;

export function buttonClass(
  variant: keyof typeof buttonStyles = "primary",
  size: ButtonSize = "normal",
) {
  return `inline-flex cursor-pointer items-center justify-center rounded-lg font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 ${buttonSizes[size]} ${buttonStyles[variant]}`;
}

export function Button({
  variant,
  size,
  className = "",
  ...props
}: ComponentProps<"button"> & {
  variant?: keyof typeof buttonStyles;
  size?: ButtonSize;
}) {
  return (
    <button
      type="button"
      {...props}
      className={`${buttonClass(variant, size)} ${className}`}
    />
  );
}

export const iconButtonClass =
  "grid size-9 cursor-pointer place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-brand";

export const iconButtonColors = "text-muted hover:bg-subtle hover:text-ink";

const dotStyles = {
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  gray: "bg-stone-400",
};

export type BadgeTone = keyof typeof dotStyles;

export function Badge({
  tone,
  children,
}: {
  tone: BadgeTone;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap">
      <span
        aria-hidden
        className={`size-2 rounded-full ${dotStyles[tone]}`}
      />
      {children}
    </span>
  );
}

export function AvailabilityBadge({ isAvailable }: { isAvailable: boolean }) {
  return isAvailable ? (
    <Badge tone="green">Available</Badge>
  ) : (
    <Badge tone="amber">On loan</Badge>
  );
}

export function TrustedBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium whitespace-nowrap text-brand">
      <svg viewBox="0 0 16 16" aria-hidden className="size-4">
        <circle cx="8" cy="8" r="7" className="fill-current" />
        <path
          d="M5 8.2l2 2 4-4.2"
          className="fill-none stroke-surface stroke-2"
        />
      </svg>
      Trusted Lender
    </span>
  );
}

export function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold tracking-tight text-heading">{title}</h1>
      {action}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="py-8 text-muted">{children}</p>;
}

export function EmptyState({
  action,
  children,
}: {
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-line-strong px-6 py-14 text-center text-muted">
      <ToolIcon category="other" isOut className="size-14 text-faint" />
      <p>{children}</p>
      {action}
    </div>
  );
}

export function List({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface px-4 sm:px-5">
      {children}
    </ul>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  ) : null;
}

export const inputClass =
  "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-base font-normal focus-visible:outline-2 focus-visible:outline-brand";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
