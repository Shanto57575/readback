import { Link } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { Container } from "./Section";

export function ClosingCta() {
  return (
    <section className="py-20 sm:py-24">
      <Container>
        <div className="grid justify-items-start gap-6 rounded-3xl border bg-card p-8 sm:p-12 md:grid-cols-[1fr_auto] md:items-center">
        <div className="grid gap-3">
          <h2 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.03em]">See it on a real order</h2>
          <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
            The demo restaurant has calls with real mistakes in them. Open one, look at the three versions, and decide
            whether Readback was right.
          </p>
        </div>
          <Button asChild size="lg">
            <Link to="/login">Try the live demo</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t">
      <Container className="flex flex-wrap items-center gap-x-8 gap-y-4 py-8 text-sm text-muted-foreground">
        <Logo className="text-foreground" />
        <p>Every order, checked.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 sm:ml-auto">
          <a href={SITE.githubUrl} className="hover:text-foreground">Source on GitHub</a>
          <a href={SITE.caseStudyUrl} className="hover:text-foreground">How it was built</a>
          <a href={`mailto:${SITE.contactEmail}`} className="hover:text-foreground">Contact</a>
          <Link to="/login" className="hover:text-foreground">Log in</Link>
        </nav>
      </Container>
    </footer>
  );
}
