import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { APP_HOME } from "@/lib/paths";
import { cn } from "@/lib/utils";

// "Log in" stays a quiet text link so "Try the live demo" is the one clear action.
export function AuthActions({ loggedIn, className }: { loggedIn: boolean; className?: string }) {
  // Keys stop React from reusing the "Log in" link for the dashboard button, which would animate its colours.
  if (loggedIn) {
    return (
      <Button key="dashboard" asChild size="sm" className={cn("rounded-full px-4", className)}>
        <Link to={APP_HOME}>Open dashboard</Link>
      </Button>
    );
  }
  return (
    <>
      <Link
        key="login"
        to="/login"
        className={cn("rounded-full px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:text-white", className)}
      >
        Log in
      </Link>
      <Button asChild size="sm" className={cn("rounded-full px-4", className)}>
        <Link to="/login">Try the live demo</Link>
      </Button>
    </>
  );
}
