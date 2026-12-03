import { ChefHat, Headset } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { TicketSlip } from "@/components/brand/TicketSlip";

type AuthCardProps = { title: string; description: string; children: ReactNode; footer: ReactNode };

// The login and register layout: a brand panel with the product's one idea on the left (wide
// screens only), the form on the right.
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <BrandPanel />
      <main className="flex flex-col px-6 py-8 sm:px-10">
        <Link to="/" className="w-fit rounded-md lg:hidden" aria-label="Readback home">
          <Logo />
        </Link>
        <div className="m-auto w-full max-w-sm py-10">
          <h1 className="text-[1.9rem] leading-tight font-bold tracking-[-0.03em]">{title}</h1>
          <p className="mt-2 text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-sm text-muted-foreground">{footer}</p>
        </div>
      </main>
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="relative hidden flex-col overflow-hidden border-r border-white/[0.06] bg-[#0b0b0e] p-10 lg:flex xl:p-14">
      <div className="bg-grid absolute inset-0" aria-hidden="true" />
      <div className="absolute -top-40 -left-40 size-[34rem] rounded-full bg-[radial-gradient(closest-side,#10b98130,transparent)] blur-2xl" aria-hidden="true" />
      <div className="absolute -right-40 -bottom-40 size-[30rem] rounded-full bg-[radial-gradient(closest-side,#06b6d425,transparent)] blur-2xl" aria-hidden="true" />
      <Link to="/" className="relative w-fit rounded-md focus-visible:outline-2 focus-visible:outline-ring" aria-label="Readback home">
        <Logo />
      </Link>
      <div className="relative mt-auto grid max-w-md gap-4">
        <p className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-[2.75rem] leading-[1.02] font-bold tracking-[-0.045em] text-transparent">
          Every order, checked.
        </p>
        <p className="leading-relaxed text-zinc-400">
          Readback compares what your phone agent confirmed with what the kitchen got, and flags the gap before the
          customer does.
        </p>
      </div>
      <div className="relative mt-10 mb-auto grid max-w-md grid-cols-2 gap-3">
        <TicketSlip
          title="Agent confirmed"
          icon={Headset}
          lines={[
            { qty: "3", name: "Beef Burger" },
            { qty: "1", name: "Large Coke" },
          ]}
          total="$31.50"
        />
        <TicketSlip
          className="mt-6 border-amber-300/25"
          title="Kitchen got"
          icon={ChefHat}
          lines={[
            { qty: "2", name: "Beef Burger", marked: true },
            { qty: "1", name: "Large Coke" },
          ]}
          total="$22.00"
          totalMarked
        />
      </div>
      <p className="relative text-xs text-zinc-500">Built for restaurants that take orders with an AI voice agent.</p>
    </aside>
  );
}
