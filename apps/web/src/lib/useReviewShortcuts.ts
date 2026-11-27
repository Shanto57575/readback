import { useEffect, useState } from "react";

type Actions = { onRealError: (index: number) => void; onFalsePositive: (index: number) => void };

// Keyboard review: j / k move through the list, e marks a real error, f a false positive.
// Keys typed into a form field are left alone.
export function useReviewShortcuts(count: number, { onRealError, onFalsePositive }: Actions) {
  const [selected, setSelected] = useState(0);
  const current = count === 0 ? -1 : Math.min(selected, count - 1);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      if (current < 0) return;
      if (event.key === "j") setSelected(Math.min(current + 1, count - 1));
      else if (event.key === "k") setSelected(Math.max(current - 1, 0));
      else if (event.key === "e") onRealError(current);
      else if (event.key === "f") onFalsePositive(current);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [count, current, onRealError, onFalsePositive]);

  return { selected: current, setSelected };
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName);
}
