import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SlipLine = { qty: string; name: string; marked?: boolean };

type TicketSlipProps = {
  title: string;
  icon: LucideIcon;
  lines: SlipLine[];
  total: string;
  totalMarked?: boolean;
  animate?: boolean; // draw the highlighter on a loop (the landing hero)
  className?: string;
};

// One version of an order as a dark glass slip: the illustration on the landing page and the
// login screen. A marked quantity or total gets the amber highlighter, as on the call page.
export function TicketSlip({ title, icon: Icon, lines, total, totalMarked, animate, className }: TicketSlipProps) {
  const mark = cn("marker rounded-sm px-1", animate && "[animation:mark-in_6s_ease-out_infinite]");
  return (
    <div className={cn("rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm backdrop-blur", className)} aria-hidden="true">
      <p className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
        <span className="grid size-5 place-items-center rounded-md bg-white/[0.07]">
          <Icon className="size-3 text-emerald-300" />
        </span>
        {title}
      </p>
      <div className="my-3 border-t border-dashed border-white/10" />
      <ul className="grid gap-2">
        {lines.map((line) => (
          <li key={line.name} className="flex items-baseline gap-2.5 text-zinc-200">
            <span className={cn("w-6 text-right font-bold tabular", line.marked && mark)}>{line.qty}</span>
            <span className="truncate">{line.name}</span>
          </li>
        ))}
      </ul>
      <div className="my-3 border-t border-dashed border-white/10" />
      <p className="flex justify-between font-semibold text-zinc-100">
        <span className="text-zinc-400">Total</span>
        <span className={cn("tabular", totalMarked && mark)}>{total}</span>
      </p>
    </div>
  );
}
