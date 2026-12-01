import type { MenuModifierResponse } from "@readback/shared";
import { useState, type FormEvent } from "react";
import { useMenuChange } from "@/api/menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = { modifier: MenuModifierResponse };

// Other ways callers say one modifier ("boro", "বড়" for Large). The API stores them as one list,
// so adding or removing sends the whole new list.
export function ModifierAliases({ modifier }: Props) {
  const change = useMenuChange();
  const [alias, setAlias] = useState("");
  const [error, setError] = useState<string | null>(null);

  function save(aliases: string[], onSuccess?: () => void) {
    setError(null);
    change.mutate(
      { method: "PATCH", path: `/modifiers/${modifier.id}`, body: { aliases } },
      { onSuccess, onError: (err) => setError(err.message) },
    );
  }

  function addAlias(event: FormEvent) {
    event.preventDefault();
    const text = alias.trim();
    if (!text || modifier.aliases.includes(text)) return;
    save([...modifier.aliases, text], () => setAlias(""));
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs" aria-label={`Aliases of ${modifier.name}`}>
      <span className="text-muted-foreground">{modifier.name}:</span>
      {modifier.aliases.map((text) => (
        <Badge key={text} variant="secondary" className="gap-1">
          {text}
          <button
            type="button"
            aria-label={`Remove alias ${text} from ${modifier.name}`}
            className="text-muted-foreground hover:text-foreground"
            onClick={() => save(modifier.aliases.filter((other) => other !== text))}
          >
            ×
          </button>
        </Badge>
      ))}
      <form onSubmit={addAlias} className="flex gap-1.5">
        <Input
          aria-label={`New alias for ${modifier.name}`}
          className="h-6 w-32 text-xs"
          placeholder="Add alias"
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
        />
        <Button type="submit" size="xs" variant="ghost" disabled={change.isPending}>
          Add
        </Button>
      </form>
      {error && <p role="alert" className="w-full text-destructive">{error}</p>}
    </div>
  );
}
