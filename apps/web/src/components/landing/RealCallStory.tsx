import { Container } from "./Section";

type Beat = { who: string; said: string; note: string; wrong?: boolean };

// A true story from the Bangla test calls (docs/experiment/results.md): a false alarm, and the fix.
const BEATS: Beat[] = [
  { who: "The customer said", said: "বড় কোক", note: "“boro coke”: a large Coke" },
  { who: "The agent read back", said: "বট কোক", note: "One sound off. The customer still said yes, and the kitchen ticket was right." },
  {
    who: "The post-call summary wrote",
    said: "বট কোক",
    note: "Readback trusted the summary as the confirmed order and raised three findings. All three were false.",
    wrong: true,
  },
];

export function RealCallStory() {
  return (
    <section className="py-24 sm:py-32">
      <Container>
        <div className="relative grid gap-12 overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-emerald-500/[0.08] via-transparent to-cyan-500/[0.06] p-8 sm:p-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
        <div className="grid content-start gap-5">
          <h2 className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-[2rem] leading-[1.1] font-bold tracking-[-0.035em] text-transparent sm:text-[2.5rem]">
            A real call, a false alarm, and the fix
          </h2>
          <p className="text-lg leading-relaxed text-zinc-400">
            A checker that cries wolf gets ignored. So when Readback got one wrong in testing, the fix went into how it
            reads a call, not into a special case.
          </p>
          <p className="leading-relaxed text-zinc-300">
            Now the confirmed order comes from the order the agent actually checked during the call, with menu names and
            prices, before the customer said yes. Replaying the same call gives no findings.
          </p>
        </div>
        <ol className="grid gap-3">
          {BEATS.map((beat) => (
            <li key={beat.who} className="grid gap-x-6 gap-y-1 rounded-2xl border border-white/[0.06] bg-black/30 p-5 sm:grid-cols-[9rem_1fr] sm:items-baseline">
              <p className="text-sm text-zinc-500">{beat.who}</p>
              <div className="grid gap-1">
                <p lang="bn" className={beat.wrong ? "text-2xl font-semibold text-white line-through decoration-red-400 decoration-2" : "text-2xl font-semibold text-white"}>
                  {beat.said}
                </p>
                <p className="text-sm leading-relaxed text-zinc-400">{beat.note}</p>
              </div>
            </li>
          ))}
        </ol>
        </div>
      </Container>
    </section>
  );
}
