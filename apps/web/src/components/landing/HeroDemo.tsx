import { ChefHat, CircleAlert, Headset, User } from "lucide-react";
import { TicketSlip, type SlipLine } from "@/components/brand/TicketSlip";

const ASKED: SlipLine[] = [
  { qty: "3", name: "Beef Burger" },
  { qty: "1", name: "Large Coke" },
];
const SENT: SlipLine[] = [
  { qty: "2", name: "Beef Burger", marked: true },
  { qty: "1", name: "Large Coke" },
];

// A small product window: the same order three times. A scan line passes over the slips, the gap
// gets highlighted, and the finding pops up. Six-second loop; still for reduced motion.
export function HeroDemo() {
  return (
    <div role="img" aria-label="Example: the agent confirmed 3 burgers, the kitchen got 2, and Readback flags it" className="relative mx-auto w-full max-w-4xl">
      <div className="absolute -inset-x-10 -top-10 -bottom-16 -z-10 rounded-[3rem] bg-[radial-gradient(closest-side,#10b98133,transparent)] blur-2xl" aria-hidden="true" />
      <div className="rounded-2xl border border-white/10 bg-[#0c0c10]/90 p-2 shadow-[0_40px_120px_-30px_#06b6d455]">
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-3 truncate text-xs text-zinc-500">Call at 12:14 PM, 1 min 47 s</span>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[0.7rem] font-semibold text-emerald-300">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
            Checking
          </span>
        </div>
        <div className="relative overflow-hidden rounded-xl border border-white/[0.06] bg-[#09090b] p-4 sm:p-6">
          <div className="bg-grid absolute inset-0 opacity-60" aria-hidden="true" />
          <div
            className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-cyan-400/25 to-transparent [animation:scan_6s_ease-in-out_infinite] motion-reduce:hidden"
            aria-hidden="true"
          />
          <div className="relative grid gap-3 sm:grid-cols-3">
            <TicketSlip title="Customer asked for" icon={User} lines={ASKED} total="$31.50" />
            <TicketSlip title="Agent confirmed" icon={Headset} lines={ASKED} total="$31.50" />
            <TicketSlip title="Kitchen got" icon={ChefHat} lines={SENT} total="$22.00" totalMarked animate className="border-amber-300/25" />
          </div>
          <div className="relative mt-4 flex justify-end">
            <div className="flex max-w-sm items-start gap-3 rounded-xl border border-red-400/25 bg-[#1a0f10]/95 p-3.5 shadow-lg [animation:pop-in_6s_ease-out_infinite]">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-400" />
              <div className="text-sm">
                <p className="font-semibold text-zinc-100">Kitchen got a different order</p>
                <p className="text-zinc-400">Beef Burger: confirmed 3, sent 2</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
