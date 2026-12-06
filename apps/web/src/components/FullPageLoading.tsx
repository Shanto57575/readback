import { LogoMark } from "@/components/brand/Logo";

// The whole-screen loading state: while the session is checked, and while a page's code loads.
export function FullPageLoading() {
  return (
    <div role="status" className="grid min-h-svh place-items-center bg-background">
      <span className="grid justify-items-center gap-3 text-sm text-muted-foreground">
        <LogoMark className="size-10 animate-pulse" />
        Loading…
      </span>
    </div>
  );
}
