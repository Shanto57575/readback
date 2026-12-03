import { CircleAlert, Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

// The three states every data page has besides "here is the data", plus the page header.

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="grid gap-3 py-2">
      <span className="sr-only">{label}</span>
      {[0.95, 0.8, 0.88].map((width) => (
        <div key={width} className="h-14 animate-pulse rounded-lg bg-muted" style={{ width: `${width * 100}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-start gap-4 rounded-xl border border-high/25 bg-high-soft p-5">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-high" aria-hidden="true" />
      <div className="grid min-w-0 flex-1 gap-1">
        <p className="font-semibold text-high">This page could not load</p>
        <p role="alert" className="text-sm text-foreground/80">
          Something went wrong: {error.message}
        </p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

type EmptyProps = { title: string; children?: ReactNode; icon?: LucideIcon; action?: ReactNode };

export function EmptyState({ title, children, icon: Icon = Inbox, action }: EmptyProps) {
  return (
    <div className="grid justify-items-center gap-3 rounded-xl border border-dashed bg-card/60 px-6 py-14 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground" aria-hidden="true">
        <Icon className="size-5" />
      </span>
      <p className="text-base font-semibold">{title}</p>
      {children && <div className="max-w-md text-sm leading-relaxed text-muted-foreground">{children}</div>}
      {action}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="grid max-w-2xl gap-1.5">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.025em]">{title}</h1>
        {description && <p className="text-[0.95rem] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
