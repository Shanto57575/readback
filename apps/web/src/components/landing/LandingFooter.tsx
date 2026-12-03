import { Link } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { Container } from "./Section";

export function ClosingCta() {
  return (
    <section className="pt-8 pb-24 sm:pb-32">
      <Container>
        <div className="relative grid justify-items-start gap-6 overflow-hidden rounded-3xl border border-emerald-400/20 bg-[radial-gradient(ellipse_at_top_right,#10b98126,transparent_60%),radial-gradient(ellipse_at_bottom_left,#06b6d41f,transparent_60%)] p-8 sm:p-14 md:grid-cols-[1fr_auto] md:items-center">
        <div className="grid gap-3">
          <h2 className="text-[2.25rem] leading-[1.1] font-bold tracking-[-0.035em] text-white">See it on a real order</h2>
          <p className="max-w-xl text-lg leading-relaxed text-zinc-400">
            The demo restaurant has calls with real mistakes in them. Open one, look at the three versions, and decide
            whether Readback was right.
          </p>
        </div>
          <Button asChild size="lg" className="h-11 px-6">
            <Link to="/login">Try the live demo</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-white/[0.06]">
      <Container className="flex flex-wrap items-center gap-x-8 gap-y-4 py-10 text-sm text-zinc-500">
        <Logo />
        <p>Every order, checked.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 sm:ml-auto">
          <a href={SITE.githubUrl} className="transition-colors hover:text-white">Source on GitHub</a>
          <a href={SITE.caseStudyUrl} className="transition-colors hover:text-white">How it was built</a>
          <a href={`mailto:${SITE.contactEmail}`} className="transition-colors hover:text-white">Contact</a>
          <Link to="/login" className="transition-colors hover:text-white">Log in</Link>
        </nav>
      </Container>
    </footer>
  );
}
