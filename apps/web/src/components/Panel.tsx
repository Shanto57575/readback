import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PanelProps = { title: string; description?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode };

// A titled white panel: the one container every page uses for a block of content.
export function Panel({ title, description, actions, className, children }: PanelProps) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card shadow-[0_1px_2px_rgb(19_32_30/0.04)]", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
        <div className="grid gap-0.5">
          <h2 className="text-[0.95rem] font-semibold tracking-[-0.01em]">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}
