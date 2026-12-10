import type { CallLatency, LatencyStages } from "@readback/shared";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// One row per conversation turn: how long each stage took, then p50 and p95 for the call.
// "–" means the provider did not measure that stage on that turn (never shown as 0).
const COLUMNS: { stage: keyof LatencyStages; label: string; title: string }[] = [
  { stage: "endpointingMs", label: "Endpointing", title: "Waiting to be sure the caller finished speaking" },
  { stage: "sttMs", label: "STT", title: "Speech-to-text" },
  { stage: "llmMs", label: "LLM", title: "The model's answer" },
  { stage: "ttsMs", label: "TTS", title: "Text-to-speech" },
  { stage: "totalMs", label: "Total", title: "Caller stops talking until the agent starts talking" },
];

const ms = (value: number | null) => (value === null ? "–" : `${Math.round(value)} ms`);

export function TurnLatency({ latency }: { latency: CallLatency }) {
  return (
    <Table aria-label="Turn latency" className="tabular">
      <TableHeader>
        <TableRow>
          <TableHead>Turn</TableHead>
          {COLUMNS.map((column) => (
            <TableHead key={column.stage} title={column.title} className="text-right">
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {latency.turns.map((turn) => (
          <TableRow key={turn.turn}>
            <TableCell>{turn.turn}</TableCell>
            {COLUMNS.map((column) => (
              <TableCell key={column.stage} className="text-right">{ms(turn[column.stage])}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <SummaryRow label="p50" stages={latency.p50} />
        <SummaryRow label="p95" stages={latency.p95} />
      </TableFooter>
    </Table>
  );
}

function SummaryRow({ label, stages }: { label: string; stages: LatencyStages }) {
  return (
    <TableRow>
      <TableCell>{label}</TableCell>
      {COLUMNS.map((column) => (
        <TableCell key={column.stage} className="text-right">{ms(stages[column.stage])}</TableCell>
      ))}
    </TableRow>
  );
}
