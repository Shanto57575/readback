import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SlipLine = { qty: string; name: string; marked?: boolean };

type TicketSlipProps = {
  title: string;
  icon: LucideIcon;
  lines: SlipLine[];
  total: string;
  totalMarked?: boolean;
  className?: string;
};

// A torn-off order slip: the illustration used on the landing page and the login screen.
// A marked quantity or total gets the highlighter stroke, the same mark the call page uses.
const TORN_EDGE = {
  maskImage: "radial-gradient(circle at 6px 100%, transparent 5px, #000 5.5px)",
  maskSize: "12px 100%",
  maskPosition: "-6px 0",
  WebkitMaskImage: "radial-gradient(circle at 6px 100%, transparent 5px, #000 5.5px)",
  WebkitMaskSize: "12px 100%",
  WebkitMaskPosition: "-6px 0",
} as const;

export function TicketSlip({ title, icon: Icon, lines, total, totalMarked, className }: TicketSlipProps) {
  return (
    <div className={cn("w-60 text-[#13201e] drop-shadow-[0_10px_24px_rgb(5_30_28/0.22)]", className)} aria-hidden="true">
      <div className="rounded-t-lg bg-white px-4 pt-4 pb-6" style={TORN_EDGE}>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0f766e]">
          <Icon className="size-3.5" />
          {title}
        </p>
        <div className="my-3 border-t border-dashed border-[#cdd7d4]" />
        <ul className="grid gap-1.5 text-sm">
          {lines.map((line) => (
            <li key={line.name} className="flex gap-2.5">
              <span className={cn("w-5 text-right font-bold tabular", line.marked && "marker")}>{line.qty}</span>
              <span>{line.name}</span>
            </li>
          ))}
        </ul>
        <div className="my-3 border-t border-dashed border-[#cdd7d4]" />
        <p className="flex justify-between text-sm font-semibold">
          <span>Total</span>
          <span className={cn("tabular", totalMarked && "marker px-1")}>{total}</span>
        </p>
      </div>
    </div>
  );
}
