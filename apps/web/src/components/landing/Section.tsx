import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// The landing page's width and vertical rhythm, in one place.
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-6 sm:px-8", className)}>{children}</div>;
}

// Section headings are centred, with the headline in a soft white-to-grey gradient.
export function SectionHeading({ title, children, align = "center" }: { title: string; children?: ReactNode; align?: "center" | "left" }) {
  return (
    <div className={cn("grid max-w-2xl gap-4", align === "center" && "mx-auto text-center")}>
      <h2 className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-[2.25rem] leading-[1.08] font-bold tracking-[-0.035em] text-transparent sm:text-[2.75rem]">
        {title}
      </h2>
      {children && <p className="text-lg leading-relaxed text-zinc-400">{children}</p>}
    </div>
  );
}
