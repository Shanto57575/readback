import type { MeResponse } from "@readback/shared";
import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router";
import { useLogout } from "@/api/auth";
import { SimulateCall } from "@/components/SimulateCall";
import { TestCall } from "@/components/TestCall";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Findings come first: the dashboard leads with problems, not with calls.
const NAV_ITEMS = [
  { to: "/", label: "Findings", end: true },
  { to: "/calls", label: "Calls", end: false },
  { to: "/tickets", label: "Kitchen", end: false },
  { to: "/menu", label: "Menu", end: false },
  { to: "/stats", label: "Stats", end: false },
];

type AppLayoutProps = { me: MeResponse; children: ReactNode };

// A sidebar on wide screens; on phones it becomes a bar on top with scrollable links.
export function AppLayout({ me, children }: AppLayoutProps) {
  const logout = useLogout();
  const navigate = useNavigate();

  function handleLogout() {
    logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) });
  }

  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-3 border-b bg-sidebar p-4 text-sidebar-foreground md:w-56 md:border-r md:border-b-0">
        <div>
          <p className="px-2 text-lg font-semibold tracking-tight">Readback</p>
          <p className="px-2 text-sm text-muted-foreground">{me.restaurant.name}</p>
        </div>

        <nav aria-label="Main" className="flex gap-1 overflow-x-auto text-sm md:grid">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-2 py-1.5 whitespace-nowrap",
                  isActive ? "bg-sidebar-accent font-medium" : "hover:bg-sidebar-accent",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <TestCall />
        <SimulateCall />

        <div className="flex items-center gap-2 md:mt-auto md:grid md:border-t md:pt-4">
          <p className="truncate px-2 text-sm" title={me.user.email}>
            {me.user.email}
          </p>
          <Button variant="outline" size="sm" onClick={handleLogout} disabled={logout.isPending}>
            Log out
          </Button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
