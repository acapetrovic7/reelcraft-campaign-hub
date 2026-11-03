import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-base font-medium">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex max-w-full flex-wrap gap-2 [&>div]:flex-wrap">{action}</div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string | undefined }) {
  return (
    <div className="stat-tile min-w-0 rounded-lg border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2 text-xs text-muted-foreground"><span>{label}</span><ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary" /></div>
      <div className="mt-5 break-words font-display text-2xl font-medium tabular-nums">{value}</div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{children}</div>;
}
