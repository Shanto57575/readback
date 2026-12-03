import { Link } from "react-router";
import { useMe } from "@/api/auth";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { APP_HOME } from "@/lib/paths";
import { Container } from "./Section";

export function LandingNav() {
  const loggedIn = Boolean(useMe().data);
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#09090b]/70 backdrop-blur-xl">
      <Container className="flex h-16 items-center gap-8">
        <Link to="/" className="rounded-md" aria-label="Readback home">
          <Logo />
        </Link>
        <nav aria-label="Page" className="hidden gap-7 text-sm text-zinc-400 md:flex">
          <a href="#how-it-works" className="transition-colors hover:text-white">How it works</a>
          <a href="#checks" className="transition-colors hover:text-white">What it checks</a>
          <a href="#beyond-english" className="transition-colors hover:text-white">Beyond English</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {/* Keys stop React from reusing the "Log in" link here, which would animate its colours. */}
          {loggedIn ? (
            <Button key="dashboard" asChild size="sm">
              <Link to={APP_HOME}>Open dashboard</Link>
            </Button>
          ) : (
            <>
              <Button key="login" asChild variant="ghost" size="sm">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/login">Try the live demo</Link>
              </Button>
            </>
          )}
        </div>
      </Container>
    </header>
  );
}
