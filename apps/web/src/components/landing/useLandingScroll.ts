import { useEffect, useState } from "react";

// True once the page has scrolled past `offset` pixels. The nav turns into a floating pill then.
export function useScrolledPast(offset: number): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > offset);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [offset]);
  return scrolled;
}

// The id of the section crossing the middle of the screen, or null (e.g. while in the hero).
export function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    // jsdom (tests) and very old browsers have no IntersectionObserver; the nav just shows no highlight.
    if (typeof IntersectionObserver === "undefined") return;
    const sections = ids.map((id) => document.getElementById(id)).filter((el) => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
          else setActive((current) => (current === entry.target.id ? null : current));
        }
      },
      // A thin band across the middle of the viewport, so only one section counts at a time.
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [ids]);
  return active;
}
