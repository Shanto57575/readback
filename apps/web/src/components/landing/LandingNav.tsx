import { Link } from "react-router";
import { useMe } from "@/api/auth";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { APP_HOME } from "@/lib/paths";
import { Container } from "./Section";

export function LandingNav() {
  const loggedIn = Boolean(useMe().data);
  return (
    <header className="border-b bg-background/85 sticky top-0 z-20 backdrop-blur">
      <Container className="flex h-16 items-center gap-6">
        <Link to="/" className="rounded-md" aria-label="Readback home">
          <Logo />
        </Link>
        <nav aria-label="Page" className="hidden gap-6 text-sm font-medium text-muted-foreground md:flex">
          <a href="#how-it-works" className="hover:text-foreground">How it works</a>
          <a href="#checks" className="hover:text-foreground">What it checks</a>
          <a href="#beyond-english" className="hover:text-foreground">Beyond English</a>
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
