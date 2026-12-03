import { cn } from "@/lib/utils";

// Stored transcripts are "User: ..." / "AI: ..." lines. Each line becomes a turn with its speaker;
// a line without a known prefix is shown as it is.
const SPEAKER = /^(User|Customer|AI|Assistant|Bot|Agent):\s*/i;

function isCustomer(name: string): boolean {
  return /^(user|customer)$/i.test(name);
}

export function Transcript({ text }: { text: string | null }) {
  if (!text) return <p className="text-sm text-muted-foreground">No transcript.</p>;
  const lines = text.split("\n").filter((line) => line.trim() !== "");

  return (
    <ol className="grid max-h-[28rem] gap-2.5 overflow-y-auto pr-1 text-sm" aria-label="Transcript">
      {lines.map((line, index) => {
        const match = SPEAKER.exec(line);
        const customer = match ? isCustomer(match[1]!) : false;
        return (
          <li key={index} className="grid grid-cols-[4.5rem_1fr] gap-3">
            <span className={cn("pt-0.5 text-xs font-semibold", customer ? "text-foreground" : "text-primary")}>
              {match ? (customer ? "Customer" : "Agent") : ""}
            </span>
            <p className="leading-relaxed whitespace-pre-wrap">{match ? line.slice(match[0].length) : line}</p>
          </li>
        );
      })}
    </ol>
  );
}
