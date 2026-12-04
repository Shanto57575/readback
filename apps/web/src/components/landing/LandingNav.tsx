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

// At the top of the page the nav is a plain transparent bar. Once you scroll it shrinks into a
// floating glass pill. The outer header keeps one height, so the page never jumps.
export function LandingNav() {
  const loggedIn = Boolean(useMe().data);
  const scrolled = useScrolledPast(24);
  const active = useActiveSection(SECTION_IDS);
  return (
    <header className="sticky top-0 z-30 h-16 px-3 sm:h-[4.5rem]">
      <div
        className={cn(
          "mx-auto flex items-center gap-6 border px-4 motion-safe:transition-all motion-safe:duration-300 sm:px-5",
          scrolled
            ? "mt-2.5 h-12 max-w-4xl rounded-full border-white/10 bg-zinc-950/75 shadow-[0_8px_32px_-8px_#000c,inset_0_1px_0_#ffffff0d] backdrop-blur-xl sm:mt-3 sm:h-13"
            : "mt-0 h-16 max-w-6xl rounded-none border-transparent bg-transparent sm:h-[4.5rem]",
        )}
      >
        <Link to="/" className="rounded-md" aria-label="Readback home">
          <Logo />
        </Link>
        <SectionLinks active={active} />
        <div className="ml-auto hidden items-center gap-1 md:flex">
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
