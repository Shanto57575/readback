import { ChefHat, CircleAlert, Headset, User } from "lucide-react";
import { Link } from "react-router";
import { TicketSlip } from "@/components/brand/TicketSlip";
import { Button } from "@/components/ui/button";
import { Container } from "./Section";

// The one bold moment of the page: the same order three times, with the gap marked.
export function Hero() {
  return (
    <section className="overflow-hidden border-b">
      <Container className="grid grid-cols-[minmax(0,1fr)] items-center gap-14 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:py-28">
        <div className="grid gap-6">
          <h1 className="text-[3rem] leading-[0.98] font-bold tracking-[-0.045em] sm:text-[4.25rem]">Every order, checked.</h1>
          <p className="max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            What the customer asked for. What the agent confirmed. What the kitchen got. Readback reads every call your AI
            phone agent takes and catches the gap.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild size="lg">
              <Link to="/login">Try the live demo</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
        </div>
        <HeroSlips />
      </Container>
    </section>
  );
}

function HeroSlips() {
  return (
    <div className="mx-auto grid w-full max-w-[40rem] gap-6" aria-label="Example: the kitchen got 2 burgers instead of 3" role="img">
      <div className="flex justify-center -space-x-2">
        <TicketSlip
          className="mt-0 hidden w-[10rem] sm:w-[12.75rem] -rotate-3 sm:block"
          title="Customer asked for"
          icon={User}
          lines={[
            { qty: "3", name: "Beef Burger" },
            { qty: "1", name: "Large Coke" },
          ]}
          total="$31.50"
        />
        <TicketSlip
          className="mt-5 w-[10rem] sm:w-[12.75rem] rotate-1"
          title="Agent confirmed"
          icon={Headset}
          lines={[
            { qty: "3", name: "Beef Burger" },
            { qty: "1", name: "Large Coke" },
          ]}
          total="$31.50"
        />
        <TicketSlip
          className="mt-10 w-[10rem] sm:w-[12.75rem] rotate-3"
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
      <div className="flex items-start gap-2.5 justify-self-end rounded-xl border border-high/25 bg-card p-3.5 shadow-lg">
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-high" aria-hidden="true" />
        <div className="text-sm">
          <p className="font-semibold">Kitchen got a different order</p>
          <p className="text-muted-foreground">Beef Burger: confirmed 3, sent 2</p>
        </div>
      </div>
    </div>
  );
}
