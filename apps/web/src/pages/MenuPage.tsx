import type { MenuItemResponse } from "@readback/shared";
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
  const currency = useMe().data?.restaurant.currency ?? "BDT";
  const verifierMenu = useMemo(() => (menu.data ? toVerifierMenu(menu.data) : null), [menu.data]);

  return (
    <div className="max-w-5xl">
      <PageHeader title="Menu" description="The source of truth every order is checked against." actions={<ImportMenuButton />} />
      {menu.isPending ? (
        <LoadingState />
      ) : menu.isError ? (
        <ErrorState error={menu.error} onRetry={() => void menu.refetch()} />
      ) : menu.data.items.length === 0 ? (
        <EmptyState title="No menu yet">Import a menu JSON file to start checking orders.</EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="grid content-start gap-6">
            {byCategory(menu.data.items).map(([category, items]) => (
              <section key={category} className="grid gap-3">
                <h2 className="text-lg font-semibold">{category}</h2>
                {items.map((item) => (
                  <MenuItemCard key={item.id} item={item} currency={currency} />
                ))}
              </section>
            ))}
          </div>
          {verifierMenu && (
            <div className="lg:sticky lg:top-8 lg:self-start">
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
