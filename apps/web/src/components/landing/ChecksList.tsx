import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Kbd } from "@/components/ui/kbd";
import { findingLabel } from "@/lib/findings";
import { cn } from "@/lib/utils";
import { Container, SectionHeading } from "./Section";

// The same plain-word labels the dashboard uses, so the page promises exactly what the product shows.
const MENU_CODES = ["UNKNOWN_ITEM", "UNAVAILABLE_ITEM", "INVALID_MODIFIER", "MISSING_REQUIRED_MODIFIER", "QTY_OUT_OF_RANGE", "PRICE_MISMATCH", "LOW_MATCH_CONFIDENCE"];
const VERSION_CODES = ["NO_READBACK", "CONFIRMED_DIFFERS_FROM_REQUESTED", "SENT_DIFFERS_FROM_CONFIRMED", "TICKET_MISSING"];

export function ChecksList() {
  return (
    <section id="checks" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="grid gap-14">
        <SectionHeading title="What it checks">
          Eleven checks, written down and tested. Each finding says what went wrong in plain words and shows the values
          it compared.
        </SectionHeading>
        <div className="grid gap-4 md:grid-cols-6">
          <Tile className="md:col-span-4" title="Against your menu" intro="Is this something you sell, the way you sell it, at the price that was said?">
            <CodeList codes={MENU_CODES} columns />
          </Tile>
          <Tile className="md:col-span-2" title="Review at keyboard speed" intro="Move through the queue and decide without touching the mouse.">
            <div className="grid gap-2.5 text-sm text-zinc-300">
              <p className="flex items-center gap-2"><Kbd>j</Kbd><Kbd>k</Kbd> next and previous</p>
              <p className="flex items-center gap-2"><Kbd>e</Kbd> real error</p>
              <p className="flex items-center gap-2"><Kbd>f</Kbd> false positive</p>
            </div>
          </Tile>
          <Tile className="md:col-span-2" title="Evidence on every finding" intro="The exact values each check compared.">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 rounded-lg border border-white/[0.06] bg-black/30 p-3 font-mono text-xs">
              <dt className="text-zinc-500">item</dt>
              <dd className="text-zinc-200">Beef Burger</dd>
              <dt className="text-zinc-500">confirmed</dt>
              <dd className="text-zinc-200">3</dd>
              <dt className="text-zinc-500">sent</dt>
              <dd className="text-amber-300">2</dd>
            </dl>
          </Tile>
          <Tile className="md:col-span-4" title="Between the three versions" intro="Did the order survive the trip from the customer's mouth to the kitchen printer?">
            <CodeList codes={VERSION_CODES} columns />
          </Tile>
        </div>
      </Container>
    </section>
  );
}

function Tile({ title, intro, className, children }: { title: string; intro: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("grid content-start gap-6 rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-7", className)}>
      <div className="grid gap-1.5">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <p className="text-zinc-400">{intro}</p>
      </div>
      {children}
    </div>
  );
}

function CodeList({ codes, columns }: { codes: string[]; columns?: boolean }) {
  return (
    <ul className={cn("grid gap-3", columns && "sm:grid-cols-2")}>
      {codes.map((code) => (
        <li key={code} className="flex items-start gap-3 text-zinc-200">
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
            <Check className="size-3" strokeWidth={3} aria-hidden="true" />
          </span>
          <span className="font-medium">{findingLabel(code)}</span>
        </li>
      ))}
    </ul>
  );
}
