import { Navigate, Outlet } from "react-router";
import { useMe } from "@/api/auth";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";

// Wraps every page that needs a session. Logged-out visitors are sent to /login.
export function ProtectedRoute() {
  const me = useMe();

  if (me.isPending) {
    return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  }
  // E.g. `pnpm dev` opened the page before the API finished starting.
  if (me.isError) {
    return (
      <div className="grid justify-items-start gap-3 p-6">
        <p role="alert" className="text-sm text-destructive">
          Could not reach the Readback API: {me.error.message}
        </p>
        <Button variant="outline" size="sm" onClick={() => void me.refetch()}>
          Try again
        </Button>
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
