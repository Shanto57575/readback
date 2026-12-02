import { cn } from "@/lib/utils";

// PLACEHOLDER brand mark until the real logo arrives (keep this file's exports when replacing it).
// A ticket slip with three lines, one per version of the order; the last one ends in a check.
export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const tile = inverted ? "#7dd8c9" : "#0f766e";
  const ink = inverted ? "#0b3936" : "#ffffff";
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={tile} />
      <path d="M9 7.5h14v17l-2.33-1.5-2.34 1.5-2.33-1.5-2.33 1.5-2.34-1.5L9 24.5z" fill={ink} opacity="0.16" />
      <path d="M11.5 12h9M11.5 15.5h9M11.5 19h4" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      <path d="m17.5 19.2 1.6 1.6 3-3.3" stroke={ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

// Mark + wordmark. `inverted` is for dark backgrounds such as the sidebar.
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark inverted={inverted} />
      <span className="text-[1.1rem] font-bold tracking-[-0.02em]">Readback</span>
    </span>
  );
}
