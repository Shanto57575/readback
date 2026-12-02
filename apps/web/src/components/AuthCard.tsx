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
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.025em]">{title}</h1>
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
    <aside className="relative hidden flex-col overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex xl:p-14">
      <Link to="/" className="w-fit rounded-md focus-visible:outline-2 focus-visible:outline-sidebar-ring" aria-label="Readback home">
        <Logo inverted />
      </Link>
      <div className="mt-auto grid max-w-md gap-4">
        <p className="text-[2.5rem] leading-[1.05] font-bold tracking-[-0.03em] text-white">Every order, checked.</p>
        <p className="leading-relaxed text-sidebar-muted">
          Readback compares what your phone agent confirmed with what the kitchen got, and flags the gap before the
          customer does.
        </p>
      </div>
      <div className="relative mt-12 mb-auto h-60">
        <TicketSlip
          className="absolute top-0 left-0 w-48 -rotate-3"
          title="Confirmed by the agent"
          icon={Headset}
          lines={[
            { qty: "3", name: "Beef Burger" },
            { qty: "1", name: "Large Coke" },
          ]}
          total="$31.50"
        />
        <TicketSlip
          className="absolute top-10 left-[11.5rem] w-48 rotate-2 xl:left-[13rem]"
          title="Sent to kitchen"
          icon={ChefHat}
          lines={[
            { qty: "2", name: "Beef Burger", marked: true },
            { qty: "1", name: "Large Coke" },
          ]}
          total="$22.00"
          totalMarked
        />
      </div>
      <p className="text-xs text-sidebar-muted">Built for restaurants that take orders with an AI voice agent.</p>
    </aside>
  );
}
