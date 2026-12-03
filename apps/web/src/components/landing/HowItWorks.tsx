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
    detail: "False-positive rate on the stats page",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 py-24 sm:py-32">
      <Container className="grid gap-14">
        <SectionHeading title="How it works">
          Readback sits next to your voice agent. It never talks to the customer; it checks the agent's work.
        </SectionHeading>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="group relative grid content-start gap-4 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/30 hover:bg-white/[0.04]"
            >
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
              <div className="flex items-center justify-between">
                <span className="bg-brand grid size-10 place-items-center rounded-xl text-primary-foreground shadow-[0_8px_24px_-8px_#10b981]">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-zinc-600 tabular">0{index + 1}</span>
              </div>
              <h3 className="text-lg font-semibold text-white">{step.title}</h3>
              <p className="leading-relaxed text-zinc-400">{step.body}</p>
              <p className="text-brand border-t border-white/[0.06] pt-4 text-sm font-semibold">{step.detail}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
