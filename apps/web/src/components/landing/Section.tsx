import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// The landing page's width and vertical rhythm, in one place.
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-6 sm:px-8", className)}>{children}</div>;
}

export function SectionHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid max-w-2xl gap-3">
      <h2 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[2.5rem]">{title}</h2>
      {children && <p className="text-lg leading-relaxed text-muted-foreground">{children}</p>}
    </div>
  );
}
