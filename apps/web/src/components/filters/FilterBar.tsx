import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";

// A row of labelled filter controls on a light panel; it wraps on narrow screens.
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border bg-card/70 p-3">{children}</div>;
}

export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-xs font-semibold text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

export type DateInputs = { from: string; to: string }; // "YYYY-MM-DD" or ""

export function DateRangeFields({ value, onChange }: { value: DateInputs; onChange: (next: DateInputs) => void }) {
  return (
    <>
      <FilterField label="From">
        <Input type="date" className="h-9 w-36" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} />
      </FilterField>
      <FilterField label="To">
        <Input type="date" className="h-9 w-36" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} />
      </FilterField>
    </>
  );
}
