import type { TicketResponse, TicketStatus } from "@readback/shared";
import { ChefHat } from "lucide-react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";
import { useMe } from "@/api/auth";
import { useTickets, useUpdateTicket } from "@/api/tickets";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatMoney } from "@/lib/format";

const COLUMNS: { status: TicketStatus; title: string; dot: string; next?: TicketStatus; action?: string }[] = [
  { status: "new", title: "New", dot: "bg-primary", next: "preparing", action: "Start preparing" },
  { status: "preparing", title: "Preparing", dot: "bg-medium", next: "ready", action: "Mark ready" },
  { status: "ready", title: "Ready", dot: "bg-success", next: "done", action: "Mark done" },
  { status: "done", title: "Done", dot: "bg-low/50" },
];

// The mock kitchen display: tickets the agent's submit_order tool created, moved left to right.
export function TicketsPage() {
  const tickets = useTickets();
  const currency = useMe().data?.restaurant.currency ?? "BDT";

  return (
    <div>
      <PageHeader title="Kitchen" description="Tickets your agent sent to the kitchen, moved left to right as they are made. A stand-in for a real kitchen display." />
      {tickets.isPending ? (
        <LoadingState />
      ) : tickets.isError ? (
        <ErrorState error={tickets.error} onRetry={() => void tickets.refetch()} />
      ) : tickets.data.items.length === 0 ? (
        <EmptyState title="No tickets yet" icon={ChefHat}>
          A ticket appears here when the agent submits an order the customer said yes to.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((column) => {
            const items = tickets.data.items.filter((ticket) => ticket.status === column.status);
            return (
              <section key={column.status} aria-label={column.title} className="grid content-start gap-3 rounded-xl border border-dashed bg-muted/50 p-3">
                <h2 className="flex items-center gap-2 px-1 text-sm font-semibold">
                  <span className={cn("size-2 rounded-full", column.dot)} aria-hidden="true" />
                  {column.title}
                  <span className="ml-auto rounded-full bg-card px-2 text-xs font-semibold text-muted-foreground tabular">{items.length}</span>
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
    <article className="grid gap-3 rounded-lg border bg-card p-3.5 text-sm shadow-[0_1px_2px_rgb(19_32_30/0.06)]">
      <div className="flex justify-between gap-2 border-b border-dashed pb-2.5">
        <span className="font-bold tracking-wide tabular">#{ticket.id.replace(/-/g, "").slice(-6).toUpperCase()}</span>
        <span className="font-semibold tabular">{formatMoney(ticket.total, currency)}</span>
      </div>
      <ul className="grid gap-1">
        {ticket.items.map((line) => (
          <li key={`${line.menuItemId}-${line.modifierIds.join(",")}`}>
            {line.quantity} × {line.name}
            {line.modifierNames.length > 0 && <span className="text-muted-foreground"> ({line.modifierNames.join(", ")})</span>}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        {ticket.callId ? <Link to={`/calls/${ticket.callId}`} className="font-medium text-primary underline-offset-4 hover:underline">{formatDateTime(ticket.createdAt)}</Link> : formatDateTime(ticket.createdAt)}
        {next && action && (
          <Button size="xs" variant="outline" disabled={update.isPending} onClick={() => update.mutate({ id: ticket.id, status: next })}>
            {action}
          </Button>
        )}
      </div>
    </article>
  );
}
