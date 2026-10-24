/**
 * Small presentational building blocks used across Alfred.
 */
import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card", className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-4 pb-3", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-fg-2 [&_svg]:size-[15px]">{icon}</span>}
        <div className="min-w-0">
          <h2 className="truncate text-[14px] font-semibold tracking-tight text-fg">{title}</h2>
          {description && <p className="truncate text-[12px] text-muted">{description}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-1">{action}</div>}
    </div>
  );
}

type BadgeTone = "neutral" | "outline" | "demo" | "good" | "warning" | "critical" | "accent" | "serious";

const BADGE: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-fg-2 border-line",
  outline: "bg-transparent text-fg-2 border-line-strong",
  demo: "bg-p-yellow/10 text-fg-2 border-p-yellow/30",
  good: "bg-good/10 text-fg-2 border-good/30",
  warning: "bg-warning/10 text-fg-2 border-warning/35",
  serious: "bg-serious/10 text-fg-2 border-serious/35",
  critical: "bg-critical/10 text-fg-2 border-critical/35",
  accent: "bg-accent-soft text-fg-2 border-accent/30",
};

export function Badge({ tone = "neutral", className, children, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[11px] font-medium leading-none whitespace-nowrap [&_svg]:size-3", BADGE[tone], className)}
      {...props}
    >
      {children}
    </span>
  );
}

export function DemoBadge({ className, label = "Demo data" }: { className?: string; label?: string }) {
  return (
    <Badge tone="demo" className={className} title="Fictional demonstration content: not real data">
      <span className="size-1.5 rounded-full bg-p-yellow" aria-hidden />
      {label}
    </Badge>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "h-9 w-full rounded-[10px] border border-line bg-surface-2/60 px-3 text-sm text-fg placeholder:text-muted outline-none transition focus:border-accent/60 focus:bg-surface focus:ring-2 focus:ring-accent/20 disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full rounded-[10px] border border-line bg-surface-2/60 px-3 py-2 text-sm leading-relaxed text-fg placeholder:text-muted outline-none transition focus:border-accent/60 focus:bg-surface focus:ring-2 focus:ring-accent/20",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "h-9 w-full appearance-none rounded-[10px] border border-line bg-surface-2/60 bg-[length:16px] bg-[right_10px_center] bg-no-repeat px-3 pr-8 text-sm text-fg outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/20",
      "bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23888%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')]",
      className,
    )}
    {...props}
  />
));
Select.displayName = "Select";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[12px] font-medium text-fg-2", className)} {...props} />;
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-surface-2 px-1 font-mono text-[10px] text-muted", className)}>{children}</kbd>;
}

export function Progress({ value, className, color = "var(--accent)" }: { value: number; className?: string; color?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      {icon && <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-surface-2 text-muted [&_svg]:size-5">{icon}</div>}
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-xs text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-center justify-between gap-2", className)}>
      <h3 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">{children}</h3>
      {action}
    </div>
  );
}

export function StatTile({ label, value, delta, tone = "flat", hint }: { label: string; value: React.ReactNode; delta?: string; tone?: "up" | "down" | "flat"; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[12px] text-muted">{label}</p>
      <p className="mt-1 text-[22px] font-semibold tracking-tight text-fg tabular-nums">{value}</p>
      {delta && (
        <p className="mt-0.5 text-[12px] leading-snug text-fg-2">
          <span className={cn("mr-1.5 inline-block size-1.5 rounded-full align-middle", tone === "up" ? "bg-good" : tone === "down" ? "bg-critical" : "bg-muted")} aria-hidden />
          {delta}
          {hint && <span className="text-muted"> · {hint}</span>}
        </p>
      )}
    </div>
  );
}
