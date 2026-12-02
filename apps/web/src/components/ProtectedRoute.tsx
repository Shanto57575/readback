import { Navigate, Outlet } from "react-router";
import { useMe } from "@/api/auth";
import { AppLayout } from "@/components/AppLayout";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

// Wraps every page that needs a session. Logged-out visitors are sent to /login.
export function ProtectedRoute() {
  const me = useMe();

  if (me.isPending) {
    return (
      <div role="status" className="grid min-h-svh place-items-center bg-background">
        <span className="grid justify-items-center gap-3 text-sm text-muted-foreground">
          <LogoMark className="size-10 animate-pulse" />
          Loading…
        </span>
      </div>
    );
  }
  // E.g. `pnpm dev` opened the page before the API finished starting.
  if (me.isError) {
    return (
      <div className="grid min-h-svh place-items-center bg-background p-6">
        <div className="grid max-w-md justify-items-start gap-4 rounded-xl border bg-card p-6">
          <LogoMark />
          <p className="font-semibold">Readback can't reach its server</p>
          <p role="alert" className="text-sm text-muted-foreground">
            Could not reach the Readback API: {me.error.message}
          </p>
          <Button variant="outline" size="sm" onClick={() => void me.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }
  if (!me.data) return <Navigate to="/login" replace />;

  return (
    <AppLayout me={me.data}>
      <Outlet />
    </AppLayout>
  );
}
