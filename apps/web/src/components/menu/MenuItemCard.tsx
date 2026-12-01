import type { MenuItemResponse } from "@readback/shared";
import { useState, type FormEvent } from "react";
import { useMenuChange } from "@/api/menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/format";
import { ModifierAliases } from "./ModifierAliases";

type Props = { item: MenuItemResponse; currency: string };

// One menu item: availability, aliases (how callers say it) and its option groups.
export function MenuItemCard({ item, currency }: Props) {
  const change = useMenuChange();
  const [alias, setAlias] = useState("");
  const [error, setError] = useState<string | null>(null);

  function addAlias(event: FormEvent) {
    event.preventDefault();
    if (!alias.trim()) return;
    setError(null);
    change.mutate(
      { method: "POST", path: `/items/${item.id}/aliases`, body: { alias } },
      { onSuccess: () => setAlias(""), onError: (err) => setError(err.message) },
    );
  }

  return (
    <article aria-label={item.name} className="grid gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="flex-1 font-semibold">{item.name}</h3>
        <span className="text-sm">{formatMoney(item.basePrice, currency)}</span>
        <Button
          size="xs"
          variant={item.available ? "outline" : "destructive"}
          aria-pressed={item.available}
          disabled={change.isPending}
          onClick={() => change.mutate({ method: "PATCH", path: `/items/${item.id}/availability`, body: { available: !item.available } })}
        >
          {item.available ? "Available" : "Unavailable"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" aria-label={`Aliases of ${item.name}`}>
        {item.aliases.map((a) => (
          <Badge key={a.id} variant="secondary" className="gap-1">
            {a.alias}
            <button
              type="button"
              aria-label={`Remove alias ${a.alias}`}
              className="text-muted-foreground hover:text-foreground"
              onClick={() => change.mutate({ method: "DELETE", path: `/aliases/${a.id}` })}
            >
              ×
            </button>
          </Badge>
        ))}
        <form onSubmit={addAlias} className="flex gap-1.5">
          <Input aria-label={`New alias for ${item.name}`} className="h-6 w-40 text-xs" placeholder="Add alias" value={alias} onChange={(e) => setAlias(e.target.value)} />
          <Button type="submit" size="xs" variant="ghost" disabled={change.isPending}>
            Add
          </Button>
        </form>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}

      {item.modifierGroups.map((group) => (
        <div key={group.id} className="text-sm">
          <p className="font-medium">
            {group.name}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {group.required ? `required, choose ${group.minSelect}–${group.maxSelect}` : `optional, up to ${group.maxSelect}`}
            </span>
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {group.modifiers.map((modifier) => (
              <button
                key={modifier.id}
                type="button"
                aria-pressed={modifier.available}
                title={modifier.available ? "Click to mark unavailable" : "Click to mark available"}
                className={`rounded-md border px-2 py-0.5 text-xs ${modifier.available ? "" : "text-muted-foreground line-through"}`}
                onClick={() => change.mutate({ method: "PATCH", path: `/modifiers/${modifier.id}`, body: { available: !modifier.available } })}
              >
                {modifier.name}
                {modifier.priceDelta !== 0 && ` ${modifier.priceDelta > 0 ? "+" : ""}${formatMoney(modifier.priceDelta, currency)}`}
              </button>
            ))}
          </div>
          <div className="mt-2 grid gap-1">
            {group.modifiers.map((modifier) => (
              <ModifierAliases key={modifier.id} modifier={modifier} />
            ))}
          </div>
        </div>
      ))}
    </article>
  );
}
