import { ACCEPT, REVIEW, matchItem, normalizeText, type Menu } from "@readback/verifier";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { splitQuantity } from "@/lib/phrase";

// Runs the verifier's matcher right here in the browser: no API call. That works because the
// verifier is pure (no I/O, no clock), so the same code runs on the server and in the page.
export function PhraseTester({ menu }: { menu: Menu }) {
  const [phrase, setPhrase] = useState("2 ta murgir burger");
  const { quantity, name } = splitQuantity(phrase);
  const match = name ? matchItem(name, menu) : null;

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Test a phrase</CardTitle>
        <CardDescription>Type what a caller might say, in English, Bangla or Banglish.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Input aria-label="Phrase" value={phrase} onChange={(e) => setPhrase(e.target.value)} />
        {phrase.trim() !== "" && (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm" aria-label="Match result">
            <dt className="text-muted-foreground">Normalized</dt>
            <dd className="font-mono">{normalizeText(phrase) || "–"}</dd>
            <dt className="text-muted-foreground">Quantity</dt>
            <dd>{quantity}</dd>
            <dt className="text-muted-foreground">Match</dt>
            <dd className="font-medium">{match ? match.item.name : "No match (UNKNOWN_ITEM)"}</dd>
            {match && (
              <>
                <dt className="text-muted-foreground">Confidence</dt>
                <dd className="flex items-center gap-2">
                  {Math.round(match.confidence * 100)}% via {match.via}
                  <BandBadge confidence={match.confidence} />
                </dd>
              </>
            )}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}

function BandBadge({ confidence }: { confidence: number }) {
  if (confidence >= ACCEPT) return <Badge variant="success">accepted (≥ {ACCEPT})</Badge>;
  if (confidence >= REVIEW) return <Badge variant="warning">needs review ({REVIEW}–{ACCEPT})</Badge>;
  return null;
}
