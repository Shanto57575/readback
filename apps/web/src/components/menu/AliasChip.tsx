import { X } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// One alias with a remove button; used for item aliases and modifier aliases alike.
export function AliasChip({ text, removeLabel, onRemove }: { text: string; removeLabel: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border bg-background py-0.5 pr-1 pl-2.5 text-xs font-medium">
      {text}
      <button
        type="button"
        aria-label={removeLabel}
        className="grid size-4 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={onRemove}
      >
        <X className="size-3" aria-hidden="true" />
      </button>
    </span>
  );
}

type AddAliasProps = { label: string; value: string; onChange: (value: string) => void; onSubmit: (event: FormEvent) => void; disabled: boolean };

export function AddAliasForm({ label, value, onChange, onSubmit, disabled }: AddAliasProps) {
  return (
    <form onSubmit={onSubmit} className="flex gap-1">
      <Input aria-label={label} className="h-7 w-36 rounded-full px-3 text-xs" placeholder="Add alias" value={value} onChange={(e) => onChange(e.target.value)} />
      <Button type="submit" size="xs" variant="ghost" className="h-7" disabled={disabled}>
        Add
      </Button>
    </form>
  );
}
