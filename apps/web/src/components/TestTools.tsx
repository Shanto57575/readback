import { ChevronDown, FlaskConical } from "lucide-react";
import { useState } from "react";
import { SimulateCall } from "@/components/SimulateCall";
import { TestCall } from "@/components/TestCall";
import { cn } from "@/lib/utils";

// The live test call and demo mode, folded into one small card at the foot of the sidebar so the
// navigation stays calm. Folding only hides them with CSS: they are rendered once, always.
export function TestTools() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-sidebar-border bg-white/[0.02]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-sidebar-ring"
      >
        <span className="grid size-6 place-items-center rounded-md bg-brand text-primary-foreground" aria-hidden="true">
          <FlaskConical className="size-3.5" />
        </span>
        Test tools
        <ChevronDown className={cn("ml-auto size-4 text-sidebar-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div className={cn("grid gap-3 border-t border-sidebar-border p-3", !open && "hidden")}>
        <TestCall />
        <SimulateCall />
      </div>
    </div>
  );
}
