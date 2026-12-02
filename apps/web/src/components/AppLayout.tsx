import type { MeResponse } from "@readback/shared";
import { BarChart3, ChefHat, ChevronDown, FlaskConical, ListChecks, LogOut, PhoneCall, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useLogout } from "@/api/auth";
import { Logo } from "@/components/brand/Logo";
import { SimulateCall } from "@/components/SimulateCall";
import { TestCall } from "@/components/TestCall";
import { cn } from "@/lib/utils";

// Findings come first: the dashboard leads with problems, not with calls.
const NAV_ITEMS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/findings", label: "Findings", icon: ListChecks },
  { to: "/calls", label: "Calls", icon: PhoneCall },
  { to: "/tickets", label: "Kitchen", icon: ChefHat },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed },
  { to: "/stats", label: "Stats", icon: BarChart3 },
];

type AppLayoutProps = { me: MeResponse; children: ReactNode };

// A deep-teal sidebar on wide screens; on phones the same panel sits on top, with a row of
// scrollable links. Every control is rendered once, whatever the screen size.
export function AppLayout({ me, children }: AppLayoutProps) {
  const logout = useLogout();
  const navigate = useNavigate();

  function handleLogout() {
    logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) });
  }

  return (
    <div className="flex min-h-svh flex-col bg-background md:flex-row">
      <aside className="flex shrink-0 flex-col gap-5 bg-sidebar px-4 pt-4 pb-3 text-sidebar-foreground md:sticky md:top-0 md:h-svh md:w-64 md:gap-6 md:overflow-y-auto md:px-4 md:py-6">
        <Link to="/" className="w-fit rounded-md px-1 focus-visible:outline-2 focus-visible:outline-sidebar-ring" aria-label="Readback home">
          <Logo inverted />
        </Link>

        <div className="rounded-lg border border-sidebar-border px-3 py-2.5">
          <p className="text-xs text-sidebar-muted">Restaurant</p>
          <p className="truncate font-semibold">{me.restaurant.name}</p>
        </div>

        <nav aria-label="Main" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] md:mx-0 md:grid md:overflow-visible md:px-0">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-sidebar-ring",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--sidebar-primary)]"
                    : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )
              }
            >
              <item.icon className="size-4" aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <TestTools />

        <div className="mt-auto flex items-center gap-2 border-t border-sidebar-border pt-3 md:pt-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-sm font-semibold uppercase" aria-hidden="true">
            {me.user.email.charAt(0)}
          </span>
          <p className="min-w-0 flex-1 truncate text-sm" title={me.user.email}>
            {me.user.email}
          </p>
          <LogoutButton onClick={handleLogout} disabled={logout.isPending} />
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 md:px-10 md:py-10">{children}</div>
      </main>
    </div>
  );
}

// The live test call and demo mode. Always open on wide screens; on phones they fold away behind
// one button so the page content is not a screen away. Rendered once either way.
function TestTools() {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-md px-1 text-sm font-medium text-sidebar-muted hover:text-sidebar-foreground md:hidden"
      >
        <FlaskConical className="size-4" aria-hidden="true" />
        Test tools
        <ChevronDown className={cn("ml-auto size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div className={cn("grid gap-3", !open && "hidden md:grid")}>
        <TestCall />
        <SimulateCall />
      </div>
    </div>
  );
}

type LogoutProps = { onClick: () => void; disabled: boolean };

function LogoutButton({ onClick, disabled }: LogoutProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-sidebar-ring disabled:opacity-50"
    >
      <LogOut className="size-4" aria-hidden="true" />
      Log out
    </button>
  );
}
