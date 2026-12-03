import type { MenuModifierResponse } from "@readback/shared";
import { useState, type FormEvent } from "react";
import { useMenuChange } from "@/api/menu";
import { AddAliasForm, AliasChip } from "./AliasChip";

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
      <span className="w-20 shrink-0 font-semibold text-muted-foreground">{modifier.name}</span>
      {modifier.aliases.map((text) => (
        <AliasChip
          key={text}
          text={text}
          removeLabel={`Remove alias ${text} from ${modifier.name}`}
          onRemove={() => save(modifier.aliases.filter((other) => other !== text))}
        />
      ))}
      <AddAliasForm label={`New alias for ${modifier.name}`} value={alias} onChange={setAlias} onSubmit={addAlias} disabled={change.isPending} />
      {error && <p role="alert" className="w-full text-destructive">{error}</p>}
    </div>
  );
}
