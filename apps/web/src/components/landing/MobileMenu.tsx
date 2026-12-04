import { Menu, X } from "lucide-react";
import { type RefObject, useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { AuthActions } from "./NavActions";

type Section = { readonly id: string; readonly label: string };

// Phones get a menu button. The panel drops down under the nav and closes on a link tap,
// Escape, a tap outside it, or when the window grows to desktop width.
export function MobileMenu({ sections, active, loggedIn }: { sections: readonly Section[]; active: string | null; loggedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);
  useCloseTriggers(open, close, rootRef);

  return (
    <div ref={rootRef} className="ml-auto md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
        className="grid size-9 place-items-center rounded-full text-zinc-300 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-3 top-full mt-2 rounded-2xl border border-white/10 bg-zinc-950 p-2 shadow-[0_24px_48px_-12px_#000] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2"
      >
        <nav aria-label="Page (mobile)" className="grid">
          {sections.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={close}
              aria-current={active === id ? "location" : undefined}
              className={cn(
                "rounded-xl px-4 py-3 text-base transition-colors hover:bg-white/[0.05]",
                active === id ? "bg-white/[0.06] text-white" : "text-zinc-300",
              )}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="mt-2 grid gap-2 border-t border-white/[0.06] px-2 pt-3 pb-1" onClick={close}>
          <AuthActions loggedIn={loggedIn} className="flex h-10 items-center justify-center" />
        </div>
      </div>
    </div>
  );
}

// While the menu is open: lock page scroll and listen for the ways to close it.
function useCloseTriggers(open: boolean, close: () => void, rootRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const desktop = window.matchMedia?.("(min-width: 768px)");
    const onWiden = (event: MediaQueryListEvent) => event.matches && close();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    desktop?.addEventListener("change", onWiden);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      desktop?.removeEventListener("change", onWiden);
    };
  }, [open, close, rootRef]);
}
