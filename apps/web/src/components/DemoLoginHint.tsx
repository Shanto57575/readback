import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

// Shown on the login page only when the build sets VITE_DEMO_EMAIL and VITE_DEMO_PASSWORD
// (the public demo). It fills the form; the person still presses "Log in".
const DEMO_EMAIL = import.meta.env.VITE_DEMO_EMAIL as string | undefined;
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD as string | undefined;

export function DemoLoginHint({ onUse }: { onUse: (email: string, password: string) => void }) {
  if (!DEMO_EMAIL || !DEMO_PASSWORD) return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-primary/25 bg-accent/60 p-4">
      <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="grid gap-2 text-sm">
        <p>
          <span className="font-semibold">Just looking around?</span> Use the demo restaurant. It has real calls
          and findings to review.
        </p>
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => onUse(DEMO_EMAIL, DEMO_PASSWORD)}>
          Fill in the demo login
        </Button>
      </div>
    </div>
  );
}
