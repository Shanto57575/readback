import type { ReactNode } from "react";

// A keyboard key, for shortcut hints.
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid min-w-5 place-items-center rounded border border-b-2 bg-card px-1 font-sans text-[0.7rem] leading-4 font-semibold text-foreground">
      {children}
    </kbd>
  );
}
