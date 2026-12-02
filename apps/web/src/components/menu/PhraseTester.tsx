import { ACCEPT, REVIEW, matchItem, normalizeText, type Menu } from "@readback/verifier";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/Panel";
import { Input } from "@/components/ui/input";
import { splitQuantity } from "@/lib/phrase";

// Runs the verifier's matcher right here in the browser: no API call. That works because the
// verifier is pure (no I/O, no clock), so the same code runs on the server and in the page.
export function PhraseTester({ menu }: { menu: Menu }) {
  const [phrase, setPhrase] = useState("2 ta murgir burger");
  const { quantity, name } = splitQuantity(phrase);
  const match = name ? matchItem(name, menu) : null;

  return (
    <Panel title="Test a phrase" description="Type what a caller might say. The match runs in your browser with the same checks the server uses.">
      <div className="grid gap-4">
        <Input aria-label="Phrase" value={phrase} onChange={(e) => setPhrase(e.target.value)} />
        {phrase.trim() !== "" && (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 rounded-lg bg-muted/50 p-3 text-sm" aria-label="Match result">
            <dt className="text-muted-foreground">Normalized</dt>
            <dd className="font-mono text-xs leading-5 break-all">{normalizeText(phrase) || "–"}</dd>
            <dt className="text-muted-foreground">Quantity</dt>
            <dd className="font-semibold tabular">{quantity}</dd>
            <dt className="text-muted-foreground">Match</dt>
            <dd className="font-semibold">{match ? match.item.name : "No match (UNKNOWN_ITEM)"}</dd>
            {match && (
              <>
                <dt className="text-muted-foreground">Confidence</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  {Math.round(match.confidence * 100)}% via {match.via}
                  <BandBadge confidence={match.confidence} />
                </dd>
              </>
            )}
          </dl>
        )}
      </div>
    </Panel>
  );
}

function BandBadge({ confidence }: { confidence: number }) {
  if (confidence >= ACCEPT) return <Badge variant="success">accepted (≥ {ACCEPT})</Badge>;
  if (confidence >= REVIEW) return <Badge variant="warning">needs review ({REVIEW}–{ACCEPT})</Badge>;
  return null;
}
