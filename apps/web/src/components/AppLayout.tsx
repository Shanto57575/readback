import type { MeResponse } from "@readback/shared";
import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router";
import { useLogout } from "@/api/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Sections that arrive in phase 3. Shown so the shell has its final shape.
const UPCOMING_SECTIONS = ["Calls", "Findings", "Menu", "Stats"];

type AppLayoutProps = { me: MeResponse; children: ReactNode };

export function AppLayout({ me, children }: AppLayoutProps) {
  const logout = useLogout();
  const navigate = useNavigate();

  function handleLogout() {
    logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) });
  }

  return (
    <div className="flex min-h-svh">
      <aside className="flex w-60 shrink-0 flex-col border-r bg-sidebar p-4 text-sidebar-foreground">
        <p className="px-2 text-lg font-semibold tracking-tight">Readback</p>
        <p className="mb-6 px-2 text-sm text-muted-foreground">{me.restaurant.name}</p>

        <nav aria-label="Main" className="grid gap-1 text-sm">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              cn("rounded-md px-2 py-1.5", isActive ? "bg-sidebar-accent font-medium" : "hover:bg-sidebar-accent")
            }
          >
            Dashboard
          </NavLink>
          {UPCOMING_SECTIONS.map((section) => (
            <span
              key={section}
              aria-disabled="true"
              className="flex items-center justify-between rounded-md px-2 py-1.5 text-muted-foreground"
            >
              {section}
              <span className="text-xs">phase 3</span>
            </span>
          ))}
        </nav>

        <div className="mt-auto grid gap-2 border-t pt-4">
          <p className="truncate px-2 text-sm" title={me.user.email}>
            {me.user.email}
          </p>
          <Button variant="outline" size="sm" onClick={handleLogout} disabled={logout.isPending}>
            Log out
          </Button>
        </div>
      </aside>

      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
