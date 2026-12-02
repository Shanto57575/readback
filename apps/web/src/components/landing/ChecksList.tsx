import { Check } from "lucide-react";
import { findingLabel } from "@/lib/findings";
import { Container, SectionHeading } from "./Section";

// The same plain-word labels the dashboard uses, so the page promises exactly what the product shows.
const GROUPS = [
  {
    title: "Against your menu",
    intro: "Is this something you sell, in a way you sell it, at the price that was said?",
    codes: ["UNKNOWN_ITEM", "UNAVAILABLE_ITEM", "INVALID_MODIFIER", "MISSING_REQUIRED_MODIFIER", "QTY_OUT_OF_RANGE", "PRICE_MISMATCH", "LOW_MATCH_CONFIDENCE"],
  },
  {
    title: "Between the three versions",
    intro: "Did the order survive the trip from the customer's mouth to the kitchen printer?",
    codes: ["NO_READBACK", "CONFIRMED_DIFFERS_FROM_REQUESTED", "SENT_DIFFERS_FROM_CONFIRMED", "TICKET_MISSING"],
  },
];

export function ChecksList() {
  return (
    <section id="checks" className="scroll-mt-16 border-b bg-card py-20 sm:py-24">
      <Container className="grid gap-12">
        <SectionHeading title="What it checks">
          Eleven checks, written down and tested. Each finding says what went wrong in plain words and shows the values
          it compared.
        </SectionHeading>
        <div className="grid gap-5 md:grid-cols-2">
          {GROUPS.map((group) => (
            <div key={group.title} className="grid content-start gap-5 rounded-2xl border bg-background p-6 sm:p-8">
              <div className="grid gap-1.5">
                <h3 className="text-lg font-semibold">{group.title}</h3>
                <p className="text-muted-foreground">{group.intro}</p>
              </div>
              <ul className="grid gap-3">
                {group.codes.map((code) => (
                  <li key={code} className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span className="font-medium">{findingLabel(code)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
