import { ClipboardCheck, PhoneCall, ScanSearch, type LucideIcon } from "lucide-react";
import { Container, SectionHeading } from "./Section";

type Step = { icon: LucideIcon; title: string; body: string; detail: string };

// A real sequence (during, after, review), so the steps are numbered.
const STEPS: Step[] = [
  {
    icon: PhoneCall,
    title: "During the call",
    body: "Before the agent reads the order back, it asks Readback to check it. Items are matched to your menu and priced, so the total the customer hears comes from your prices, not the model's arithmetic.",
    detail: "Works with Vapi tool calls",
  },
  {
    icon: ScanSearch,
    title: "After the call",
    body: "Readback lines up three versions of the order: what the customer asked for, what the agent confirmed, and the ticket the kitchen got. Any difference becomes a finding with the evidence attached.",
    detail: "11 checks on every call",
  },
  {
    icon: ClipboardCheck,
    title: "A person decides",
    body: "Findings land in a review queue, newest first. Mark each one as a real error or a false positive, with the keyboard if you like. Those answers keep the checks honest.",
    detail: "False-positive rate tracked on the stats page",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-b py-20 sm:py-24">
      <Container className="grid gap-12">
        <SectionHeading title="How it works">
          Readback sits next to your voice agent. It never talks to the customer; it checks the agent's work.
        </SectionHeading>
        <ol className="grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="grid content-start gap-4 rounded-2xl border bg-card p-6">
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-muted-foreground tabular">Step {index + 1}</span>
              </div>
              <h3 className="text-lg font-semibold">{step.title}</h3>
              <p className="leading-relaxed text-muted-foreground">{step.body}</p>
              <p className="border-t pt-4 text-sm font-medium text-primary">{step.detail}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
