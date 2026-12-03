import type { MeResponse } from "@readback/shared";
import { BarChart3, ChefHat, ListChecks, LogOut, Menu, PhoneCall, UtensilsCrossed, X, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useLogout } from "@/api/auth";
import { Logo } from "@/components/brand/Logo";
import { TestTools } from "@/components/TestTools";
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

// A fixed sidebar on wide screens; on phones the same sidebar slides in from the left behind a
// menu button. Every control is rendered once, whatever the screen size.
export function AppLayout({ me, children }: AppLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-svh bg-background md:flex">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur md:hidden">
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
          className="grid size-9 place-items-center rounded-lg border bg-white/[0.03] hover:bg-white/[0.07]"
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>
        <Logo />
      </header>

      {drawerOpen && <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-200",
          "md:sticky md:top-0 md:z-auto md:h-svh md:w-60 md:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <SidebarContent me={me} onClose={() => setDrawerOpen(false)} />
      </aside>

      <main className="min-w-0 flex-1">
        <div key={pathname} className="animate-rise mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
          {children}
        </div>
      </main>
    </div>
  );
}

function SidebarContent({ me, onClose }: { me: MeResponse; onClose: () => void }) {
  return (
    <div className="flex h-full flex-col gap-6 overflow-x-hidden overflow-y-auto px-3 py-4">
      <div className="flex items-center justify-between px-2">
        <Link to="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-sidebar-ring" aria-label="Readback home">
          <Logo />
        </Link>
        <button type="button" aria-label="Close menu" onClick={onClose} className="grid size-8 place-items-center rounded-md text-sidebar-muted hover:bg-white/[0.06] md:hidden">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-sidebar-border bg-white/[0.02] px-3 py-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-sm font-bold" aria-hidden="true">
          {me.restaurant.name.charAt(0)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{me.restaurant.name}</p>
          <p className="text-xs text-sidebar-muted">Restaurant</p>
        </div>
      </div>

      <nav aria-label="Main" className="grid gap-0.5">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sidebar-ring",
                isActive ? "bg-white/[0.06] text-white" : "text-sidebar-muted hover:bg-white/[0.03] hover:text-sidebar-foreground",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="bg-brand absolute inset-y-1.5 left-0 w-0.5 rounded-full" aria-hidden="true" />}
                <item.icon className={cn("size-4", isActive && "text-sidebar-primary")} aria-hidden="true" />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto grid grid-cols-[minmax(0,1fr)] gap-3">
        <TestTools />
        <AccountRow email={me.user.email} />
      </div>
    </div>
  );
}

function AccountRow({ email }: { email: string }) {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-2.5 border-t border-sidebar-border px-1 pt-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-primary-foreground uppercase" aria-hidden="true">
        {email.charAt(0)}
      </span>
      <p className="min-w-0 flex-1 truncate text-sm text-sidebar-foreground" title={email}>
        {email}
      </p>
      <button
        type="button"
        aria-label="Log out"
        title="Log out"
        disabled={logout.isPending}
        onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) })}
        className="grid size-8 place-items-center rounded-md text-sidebar-muted transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-sidebar-ring disabled:opacity-50"
      >
        <LogOut className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
