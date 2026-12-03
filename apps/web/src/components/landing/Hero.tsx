import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { HeroDemo } from "./HeroDemo";
import { Container } from "./Section";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid absolute inset-0 -z-10" aria-hidden="true" />
      <div
        className="absolute top-[-18rem] left-1/2 -z-10 h-[36rem] w-[64rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,#10b98140,#06b6d41a_60%,transparent)] blur-3xl"
        aria-hidden="true"
      />
      <Container className="grid justify-items-center gap-14 pt-20 pb-24 text-center sm:pt-28">
        <div className="grid justify-items-center gap-7">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-sm text-zinc-300 backdrop-blur">
            <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" aria-hidden="true" />
            For restaurants that take orders with an AI voice agent
          </p>
          <h1 className="bg-gradient-to-b from-white via-white to-zinc-500 bg-clip-text pb-2 text-[3.25rem] leading-[0.95] font-bold tracking-[-0.05em] text-transparent sm:text-[5.5rem]">
            Every order, checked.
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-zinc-400 sm:text-xl">
            What the customer asked for. What the agent confirmed. What the kitchen got. Readback reads every call your AI
            phone agent takes and catches the gap before the customer does.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Button asChild size="lg" className="h-11 px-6">
              <Link to="/login">Try the live demo</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-6">
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
        </div>
        <HeroDemo />
      </Container>
    </section>
  );
}
