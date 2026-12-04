import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useMe } from "@/api/auth";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";
import { MobileMenu } from "./MobileMenu";
import { AuthActions } from "./NavActions";
import { useActiveSection, useScrolledPast } from "./useLandingScroll";

const NAV_SECTIONS = [
  { id: "how-it-works", label: "How it works" },
  { id: "checks", label: "What it checks" },
  { id: "beyond-english", label: "Beyond English" },
] as const;
const SECTION_IDS = NAV_SECTIONS.map((section) => section.id);

// A floating glass pill from the start, with a gap above it. Once you scroll it narrows and turns
// more solid. Mobile first: logo + menu button on phones; from md up, a three-column grid keeps the
// section links truly centred. The outer header keeps one height, so the page never jumps.
export function LandingNav() {
  const loggedIn = Boolean(useMe().data);
  const scrolled = useScrolledPast(24);
  const active = useActiveSection(SECTION_IDS);
  return (
    <header className="sticky top-0 z-30 h-[4.75rem] px-3 pt-3 md:h-[5.5rem] md:px-6 md:pt-4">
      <div
        className={cn(
          "mx-auto flex h-14 items-center justify-between rounded-2xl border pr-2 pl-3",
          "md:grid md:grid-cols-[1fr_auto_1fr] md:rounded-full md:pl-5",
          "motion-safe:transition-[max-width,background-color,border-color,box-shadow] motion-safe:duration-300",
          scrolled
            ? "max-w-5xl border-white/[0.12] bg-zinc-950/80 shadow-[0_12px_40px_-12px_#000,inset_0_1px_0_#ffffff14] backdrop-blur-xl"
            : "max-w-6xl border-white/[0.07] bg-white/[0.025] shadow-[inset_0_1px_0_#ffffff0a] backdrop-blur-md",
        )}
      >
        <Link to="/" className="flex items-center justify-self-start rounded-md" aria-label="Readback home">
          <Logo />
        </Link>
        <SectionLinks active={active} />
        <div className="hidden items-center justify-self-end gap-1 md:flex">
          <AuthActions loggedIn={loggedIn} />
        </div>
        <MobileMenu sections={NAV_SECTIONS} active={active} loggedIn={loggedIn} />
      </div>
    </header>
  );
}

// The desktop links. A soft pill slides under whichever section you are reading.
function SectionLinks({ active }: { active: string | null }) {
  const listRef = useRef<HTMLElement>(null);
  const [marker, setMarker] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const link = active ? listRef.current?.querySelector<HTMLElement>(`[data-section="${active}"]`) : null;
    setMarker(link ? { left: link.offsetLeft, width: link.offsetWidth } : null);
  }, [active]);

  return (
    <nav ref={listRef} aria-label="Page" className="relative hidden items-center text-sm md:flex">
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 rounded-full bg-white/[0.07] motion-safe:transition-all motion-safe:duration-300",
          marker ? "opacity-100" : "opacity-0",
        )}
        style={marker ?? undefined}
      />
      {NAV_SECTIONS.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          data-section={id}
          aria-current={active === id ? "location" : undefined}
          className={cn(
            "relative rounded-full px-3.5 py-1.5 transition-colors hover:text-white",
            active === id ? "text-white" : "text-zinc-400",
          )}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
