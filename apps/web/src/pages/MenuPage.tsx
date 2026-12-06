import type { MenuItemResponse } from "@readback/shared";
import { UtensilsCrossed } from "lucide-react";
import { useMemo } from "react";
import { useMe } from "@/api/auth";
import { useMenu } from "@/api/menu";
import { ImportMenuButton } from "@/components/menu/ImportMenuButton";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { PhraseTester } from "@/components/menu/PhraseTester";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { toVerifierMenu } from "@/lib/verifier-menu";

export function MenuPage() {
  const menu = useMenu();
  const me = useMe().data;
  const currency = me?.restaurant.currency ?? "BDT";
  const readOnly = me?.user.readOnly ?? false;
  const verifierMenu = useMemo(() => (menu.data ? toVerifierMenu(menu.data) : null), [menu.data]);

  return (
    <div>
      <PageHeader
        title="Menu"
        description="Every order is checked against this menu. Aliases teach Readback the other ways callers say an item or an option."
        actions={readOnly ? undefined : <ImportMenuButton />}
      />
      {readOnly && (
        <p role="note" className="mb-6 rounded-lg border px-4 py-3 text-sm text-muted-foreground">
          The demo menu is read-only. Register your own restaurant to edit a menu. The phrase tester
          still works.
        </p>
      )}
      {menu.isPending ? (
        <LoadingState />
      ) : menu.isError ? (
        <ErrorState error={menu.error} onRetry={() => void menu.refetch()} />
      ) : menu.data.items.length === 0 ? (
        <EmptyState title="No menu yet" icon={UtensilsCrossed} action={readOnly ? undefined : <ImportMenuButton />}>
          Import your menu as a JSON file. Orders are checked against it from the next call on.
        </EmptyState>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          {/* A disabled fieldset disables every button and input inside it at once. */}
          <fieldset disabled={readOnly} className="grid min-w-0 content-start gap-6">
            {byCategory(menu.data.items).map(([category, items]) => (
              <section key={category} className="grid gap-3">
                <h2 className="flex items-baseline gap-2 text-lg font-semibold tracking-[-0.01em]">
                  {category}
                  <span className="text-sm font-normal text-muted-foreground tabular" aria-hidden="true">{items.length}</span>
                </h2>
                {items.map((item) => (
                  <MenuItemCard key={item.id} item={item} currency={currency} />
                ))}
              </section>
            ))}
          </fieldset>
          {verifierMenu && (
            <div className="lg:sticky lg:top-10 lg:self-start">
              <PhraseTester menu={verifierMenu} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Categories in menu order.
function byCategory(items: MenuItemResponse[]): [string, MenuItemResponse[]][] {
  const groups = new Map<string, MenuItemResponse[]>();
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  return [...groups.entries()];
}
