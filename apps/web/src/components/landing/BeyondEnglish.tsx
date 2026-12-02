import { Container, SectionHeading } from "./Section";

// Results from the Bangla test calls (docs/experiment/results.md). Small numbers, said plainly.
// PLACEHOLDER: swap in numbers from the English demo restaurant once it has real traffic.
const RESULTS = [
  { value: "3 of 3", label: "Bangla and Banglish test orders reached the kitchen correctly, including a mid-call change" },
  { value: "0 → 3", label: "correct totals read back, once the agent took prices from Readback instead of adding them up itself" },
  { value: "5 → 0", label: "false alarms on options like “boro” and “no onion”, after menu aliases were added" },
];

export function BeyondEnglish() {
  return (
    <section id="beyond-english" className="scroll-mt-16 border-b py-20 sm:py-24">
      <Container className="grid gap-12">
        <SectionHeading title="Works beyond English">
          Many restaurants take orders in more than one language. Readback was tested on real Bangla and Banglish calls,
          where menu names arrive in another script and half the words are English.
        </SectionHeading>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <dl className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-3">
            {RESULTS.map((result) => (
              <div key={result.value} className="grid content-start gap-2 bg-card p-6">
                <dt className="order-2 text-sm leading-relaxed text-muted-foreground">{result.label}</dt>
                <dd className="order-1 text-[2rem] leading-none font-bold tracking-[-0.03em] text-primary tabular">{result.value}</dd>
              </div>
            ))}
          </dl>
          <TranscriptSample />
        </div>

        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          One speaker, eight test calls over a browser, December 2026. These numbers show the setup works; they are not
          a rate. A multilingual transcriber wrote Bangla speech in Hindi script and failed every call, so Readback
          uses the Bangla model for Bangla.
        </p>
      </Container>
    </section>
  );
}

function TranscriptSample() {
  return (
    <figure className="grid content-start gap-4 rounded-2xl border bg-card p-6">
      <div className="grid grid-cols-[4.5rem_1fr] gap-3 text-sm">
        <span className="pt-1 text-xs font-semibold">Customer</span>
        <p lang="bn" className="text-lg leading-snug">দুইটা চিকেন বার্গার, নো অনিয়ন, আর একটা বড় কোক।</p>
        <span className="pt-0.5 text-xs font-semibold text-primary">Matched</span>
        <ul className="grid gap-1">
          <li><span className="font-semibold tabular">2</span> Chicken Burger, No Onion</li>
          <li><span className="font-semibold tabular">1</span> Coke, Large</li>
        </ul>
      </div>
      <figcaption className="border-t pt-3 text-xs text-muted-foreground">
        Menu names, options and sizes are matched across scripts and spellings.
      </figcaption>
    </figure>
  );
}
