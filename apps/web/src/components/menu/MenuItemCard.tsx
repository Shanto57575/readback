import type { MenuItemResponse } from "@readback/shared";
import { useState, type FormEvent } from "react";
import { useMenuChange } from "@/api/menu";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AddAliasForm, AliasChip } from "./AliasChip";
import { ModifierAliases } from "./ModifierAliases";

type Props = { item: MenuItemResponse; currency: string };
type Group = MenuItemResponse["modifierGroups"][number];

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
    <article aria-label={item.name} className={cn("grid gap-4 rounded-xl border bg-card p-5", !item.available && "bg-card/60")}>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className={cn("flex-1 text-base font-semibold", !item.available && "text-muted-foreground")}>{item.name}</h3>
        <span className="font-semibold tabular">{formatMoney(item.basePrice, currency)}</span>
        <button
          type="button"
          aria-pressed={item.available}
          disabled={change.isPending}
          onClick={() => change.mutate({ method: "PATCH", path: `/items/${item.id}/availability`, body: { available: !item.available } })}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors disabled:opacity-50",
            item.available ? "border-success/30 bg-success-soft text-success hover:bg-success-soft/70" : "border-high/30 bg-high-soft text-high hover:bg-high-soft/70",
          )}
        >
          <span className={cn("size-1.5 rounded-full", item.available ? "bg-success" : "bg-high")} aria-hidden="true" />
          {item.available ? "Available" : "Unavailable"}
        </button>
      </div>

      <div className="grid gap-2">
        <p className="text-xs font-semibold text-muted-foreground">Callers also say</p>
        <div className="flex flex-wrap items-center gap-1.5" aria-label={`Aliases of ${item.name}`}>
          {item.aliases.map((a) => (
            <AliasChip
              key={a.id}
              text={a.alias}
              removeLabel={`Remove alias ${a.alias}`}
              onRemove={() => change.mutate({ method: "DELETE", path: `/aliases/${a.id}` })}
            />
          ))}
          <AddAliasForm label={`New alias for ${item.name}`} value={alias} onChange={setAlias} onSubmit={addAlias} disabled={change.isPending} />
        </div>
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </div>

      {item.modifierGroups.map((group) => (
        <ModifierGroup key={group.id} group={group} currency={currency} />
      ))}
    </article>
  );
}

function ModifierGroup({ group, currency }: { group: Group; currency: string }) {
  const change = useMenuChange();
  return (
    <div className="grid gap-3 rounded-lg bg-muted/50 p-3.5 text-sm">
      <p className="font-semibold">
        {group.name}{" "}
        <span className="text-xs font-normal text-muted-foreground">
          {group.required ? `required, choose ${group.minSelect}–${group.maxSelect}` : `optional, up to ${group.maxSelect}`}
        </span>
      </p>
      <div className="flex flex-wrap gap-1.5">
        {group.modifiers.map((modifier) => (
          <button
            key={modifier.id}
            type="button"
            aria-pressed={modifier.available}
            title={modifier.available ? "Click to mark unavailable" : "Click to mark available"}
            className={cn(
              "rounded-md border bg-card px-2.5 py-1 text-xs font-medium hover:border-input",
              !modifier.available && "bg-transparent text-muted-foreground line-through",
            )}
            onClick={() => change.mutate({ method: "PATCH", path: `/modifiers/${modifier.id}`, body: { available: !modifier.available } })}
          >
            {modifier.name}
            {modifier.priceDelta !== 0 && (
              <span className="ml-1 text-muted-foreground tabular">
                {`${modifier.priceDelta > 0 ? "+" : ""}${formatMoney(modifier.priceDelta, currency)}`}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="grid gap-1.5 border-t border-dashed pt-3">
        {group.modifiers.map((modifier) => (
          <ModifierAliases key={modifier.id} modifier={modifier} />
        ))}
      </div>
    </div>
  );
}
