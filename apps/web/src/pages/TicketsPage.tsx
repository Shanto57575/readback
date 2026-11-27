import type { TicketResponse, TicketStatus } from "@readback/shared";
import { Link } from "react-router";
import { useMe } from "@/api/auth";
import { useTickets, useUpdateTicket } from "@/api/tickets";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatMoney } from "@/lib/format";

const COLUMNS: { status: TicketStatus; title: string; next?: TicketStatus; action?: string }[] = [
  { status: "new", title: "New", next: "preparing", action: "Start preparing" },
  { status: "preparing", title: "Preparing", next: "ready", action: "Mark ready" },
  { status: "ready", title: "Ready", next: "done", action: "Mark done" },
  { status: "done", title: "Done" },
];

// The mock kitchen display: tickets the agent's submit_order tool created, moved left to right.
export function TicketsPage() {
  const tickets = useTickets();
  const currency = useMe().data?.restaurant.currency ?? "BDT";

  return (
    <div>
      <PageHeader title="Kitchen" description="Tickets the agent sent to the kitchen. This is a mock kitchen display." />
      {tickets.isPending ? (
        <LoadingState />
      ) : tickets.isError ? (
        <ErrorState error={tickets.error} onRetry={() => void tickets.refetch()} />
      ) : tickets.data.items.length === 0 ? (
        <EmptyState title="No tickets yet">A ticket appears when the agent submits a valid order.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((column) => {
            const items = tickets.data.items.filter((ticket) => ticket.status === column.status);
            return (
              <section key={column.status} aria-label={column.title} className="grid content-start gap-3 rounded-lg bg-muted/40 p-3">
                <h2 className="font-semibold">
                  {column.title} <span className="text-sm font-normal text-muted-foreground">({items.length})</span>
                </h2>
                {items.map((ticket) => (
                  <TicketCard key={ticket.id} ticket={ticket} currency={currency} next={column.next} action={column.action} />
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

type CardProps = { ticket: TicketResponse; currency: string; next?: TicketStatus; action?: string };

function TicketCard({ ticket, currency, next, action }: CardProps) {
  const update = useUpdateTicket();
  return (
    <article className="grid gap-2 rounded-md border bg-card p-3 text-sm shadow-xs">
      <div className="flex justify-between gap-2">
        <span className="font-mono font-semibold">#{ticket.id.replace(/-/g, "").slice(-6).toUpperCase()}</span>
        <span>{formatMoney(ticket.total, currency)}</span>
      </div>
      <ul className="grid gap-0.5">
        {ticket.items.map((line) => (
          <li key={`${line.menuItemId}-${line.modifierIds.join(",")}`}>
            {line.quantity} × {line.name}
            {line.modifierNames.length > 0 && <span className="text-muted-foreground"> ({line.modifierNames.join(", ")})</span>}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        {ticket.callId ? <Link to={`/calls/${ticket.callId}`} className="underline-offset-4 hover:underline">{formatDateTime(ticket.createdAt)}</Link> : formatDateTime(ticket.createdAt)}
        {next && action && (
          <Button size="xs" variant="outline" disabled={update.isPending} onClick={() => update.mutate({ id: ticket.id, status: next })}>
            {action}
          </Button>
        )}
      </div>
    </article>
  );
}
