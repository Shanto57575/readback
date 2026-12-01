# 01: Architecture

## 1. System overview

```mermaid
flowchart LR
  Caller((Caller in browser)) -->|web call, @vapi-ai/web| Vapi[Vapi assistant]
  Vapi -->|tool-calls: submit_order| Tool[/api/vapi/:connectionId/tools/]
  Tool --> V1[verifier: validate order] --> Tool
  Tool -->|valid| KT[(kitchen_tickets)]
  Vapi -->|server messages: end-of-call-report, status-update| WH[/api/webhooks/vapi/:connectionId/]
  WH --> RAW[(webhook_events: raw)]
  RAW --> PROC[processor] --> CALLS[(calls + order_snapshots)]
  PROC --> V2[verifier: 3-way check] --> F[(findings)]
  REC[reconciliation job: GET /call] --> PROC
  Web[React dashboard] -->|session cookie| API[Express API] --> DB[(Postgres)]
```

## 2. Repo layout

```
apps/api/src/
  app.ts, server.ts, env.ts          Express app, startup, Zod-validated env
  auth/                              register, login, logout, session middleware
  routes/                            menu, calls, findings, tickets, stats
  vapi/webhook.route.ts              receiver: verify, store raw, return 200 fast
  vapi/tools.route.ts                submit_order tool endpoint
  vapi/adapter.ts                    Vapi payload -> NormalizedCall
  vapi/client.ts                     small fetch client (GET /call); no server SDK
  processing/processEvent.ts         raw event -> call, snapshots, findings
  processing/reconcile.ts            recover missed calls from GET /call
  db.ts                              Prisma client
apps/api/prisma/schema.prisma, migrations/, seed.ts
apps/api/test/                       Vitest + Supertest; fixtures/ holds JSON payloads
apps/web/src/                        pages/, components/, api/ (TanStack Query hooks)
packages/shared/src/                 Zod schemas + types shared by API and web
packages/verifier/src/               pure functions (see section 5)
packages/verifier/test/scenarios/    scenario fixtures (see phase 1)
docs/                                these docs + verification-log.md
```

## 3. Data model (Prisma; key fields only)

| Model | Key fields | Constraints / indexes |
|---|---|---|
| `Restaurant` (tenant) | id, name, currency (e.g. "BDT", "USD"), timezone | |
| `User` | id, restaurantId, email, passwordHash | unique(email) |
| `Session` | id (random 32 bytes, hex), userId, expiresAt | index(userId) |
| `ProviderConnection` | id, restaurantId, provider ("vapi"), authMode ("bearer" \| "hmac"), secretEncrypted or secretHash, assistantId? | one per restaurant for now |
| `MenuItem` | id, restaurantId, name, category, basePrice (int), available (bool) | index(restaurantId) |
| `MenuAlias` | id, menuItemId, alias, normalized | unique(restaurantId, normalized) |
| `ModifierGroup` | id, menuItemId, name, required (bool), minSelect, maxSelect | |
| `Modifier` | id, groupId, name, priceDelta (int), available, aliases (text[]) | Aliases only need to be unique inside one item, so a list, not a table (added 2026-12-01) |
| `WebhookEvent` | id, connectionId, dedupKey, type, payload (Json), receivedAt, processedAt?, error? | **unique(connectionId, dedupKey)** |
| `Call` | id, restaurantId, providerCallId, status, endedReason?, startedAt?, endedAt?, durationSec?, costUsd?, detectedLanguage?, transcriptOriginal?, summaryEn?, transcriberConfig? (label used in the experiment), raw (Json) | **unique(restaurantId, providerCallId)** |
| `OrderSnapshot` | id, callId, kind ("requested" \| "confirmed" \| "sent"), items (Json, see ExtractedOrder), statedTotal? (int), source ("analysis" \| "structured_output" \| "tool_call") | unique(callId, kind) |
| `KitchenTicket` | id, restaurantId, callId?, items (Json, resolved lines), total (int), status ("new" \| "preparing" \| "ready" \| "done"), idempotencyKey | unique(restaurantId, idempotencyKey) |
| `OrderQuote` | id, restaurantId, providerCallId, toolCallId, items (Json, resolved lines), total (int) | unique(restaurantId, providerCallId, toolCallId). One per valid `check_order` call; the latest is the call's confirmed snapshot (added 2026-12-02) |
| `Finding` | id, restaurantId, callId, code, severity ("high" \| "medium" \| "low"), message, evidence (Json), reviewStatus ("open" \| "confirmed_error" \| "false_positive"), reviewedAt? | index(restaurantId, reviewStatus) |
| `DailySpend` | restaurantId, date, usd | unique(restaurantId, date) |

The `reviewStatus` values are how the verifier gets measured. **False-positive rate** is
`false_positive / reviewed` and belongs in the write-up.

## 4. Provider adapter interface

```ts
interface VoiceProviderAdapter {
  verifyRequest(rawBody: Buffer, headers: Record<string, string | undefined>, conn: ProviderConnection): boolean;
  dedupKey(payload: unknown): string;         // Vapi: `${message.type}:${message.call.id}` (VERIFY call.id location)
  normalize(payload: unknown): NormalizedCall | null; // null = an event type we ignore
}
```

Only `VapiAdapter` is implemented. The interface exists so that a Retell adapter could be added
later without touching the processor.

## 5. The verifier (`packages/verifier`): the heart of the project

```ts
type ExtractedLine  = { name: string; quantity: number; modifiers: string[]; note?: string };
type ExtractedOrder = { lines: ExtractedLine[]; statedTotal?: number };
type ResolvedLine   = { menuItemId: string; name: string; quantity: number;
                        modifierIds: string[]; unitPrice: number; lineTotal: number;
                        matchConfidence: number };
type Finding        = { code: FindingCode; severity: "high" | "medium" | "low";
                        message: string; evidence: Record<string, unknown> };

resolveOrder(order: ExtractedOrder, menu: Menu): { lines: ResolvedLine[]; findings: Finding[] }
compareOrders(a: ResolvedLine[], b: ResolvedLine[], labels: [string, string]): Finding[]
verifyCall(input: { requested?, confirmed?, sent?, menu, ticketCreated: boolean }): Finding[]
```

**Matching pipeline:**
1. Normalize the input: Unicode NFC, lowercase, trim, collapse spaces, strip punctuation,
   convert Bangla digits (০-৯) to ASCII.
2. Look for an exact alias match.
3. Otherwise, fall back to a fuzzy match using a hand-written Levenshtein similarity.
   - At or above 0.85, accept it.
   - From 0.70 to 0.85, accept it and add a `LOW_MATCH_CONFIDENCE` finding.
   - Below 0.70, it's `UNKNOWN_ITEM`.
   - These thresholds are constants with tests.

**Finding codes:**

| Code | Severity | Meaning |
|---|---|---|
| `UNKNOWN_ITEM` | high | Item doesn't match any menu item or alias |
| `UNAVAILABLE_ITEM` | high | Item exists but `available=false` |
| `INVALID_MODIFIER` | medium | Modifier doesn't belong to that item |
| `MISSING_REQUIRED_MODIFIER` | medium | A required group was not chosen (e.g. size) |
| `QTY_OUT_OF_RANGE` | medium | Quantity ≤ 0 or above `MAX_QTY_PER_LINE` (default 20) |
| `PRICE_MISMATCH` | high | Stated total ≠ computed total |
| `NO_READBACK` | medium | A ticket was sent but there's no confirmed snapshot |
| `CONFIRMED_DIFFERS_FROM_REQUESTED` | high | The agent's read-back doesn't match what the customer asked for |
| `SENT_DIFFERS_FROM_CONFIRMED` | high | The kitchen got something different from what was confirmed |
| `TICKET_MISSING` | high | An order was confirmed but no ticket exists |
| `LOW_MATCH_CONFIDENCE` | low | A fuzzy match needs human review |

The evidence on each finding must hold the exact values compared, so a reviewer can see why it
fired.

**Honest limitation, to be stated in the UI and the write-up:** the requested snapshot comes from
LLM extraction in Vapi's post-call analysis, so extraction itself can be wrong. That's why there's
a review queue and a measured false-positive rate.

**Confirmed comes from the tool when it can (since 2026-12-02).** The agent reads back exactly
what `check_order` returned, so the latest saved quote is the confirmed snapshot (source
`tool_call`). Only the stated total still comes from the analysis (`confirmedTotal`, what the
agent actually said), so a misread total is still caught. Calls without a quote fall back to the
analysis `confirmedOrder`. A live Bangla call showed why: the agent mispronounced "বড় কোক", the
analysis copied it, and a correct call got 3 false findings.

## 6. Webhook flow

1. `POST /api/webhooks/vapi/:connectionId` reads the raw body.
2. Verify auth per connection:
   - **Bearer / X-Vapi-Secret:** constant-time compare.
   - **HMAC:** headers `x-signature` and `x-timestamp`. Reject requests older than 5 minutes.
     Accept either `{timestamp}.{body}` or the bare body, and record in the verification log
     which one Vapi actually uses (VERIFY).
   - Ignore `X-Vapi-Signature`.
3. Read the event type from `message.type`. Insert into `WebhookEvent` with the dedup key; on a
   unique-constraint conflict, it's a duplicate, so return 200.
4. Return 200 right away. Process in-process right after the response, which keeps things simple
   with no queue. Unprocessed rows (`processedAt IS NULL`) are retried on startup and every 5
   minutes.
5. The processor upserts the `Call`, builds the snapshots, runs `verifyCall`, and replaces that
   call's findings in one transaction.
6. Vapi does not retry by default. Configure `server.backoffPlan` (phase 4) and run
   reconciliation with `GET /call`.

## 7. Security

- Passwords are hashed with argon2 (or bcrypt if argon2 won't build).
- Sessions are an httpOnly, `SameSite=Lax`, `Secure` cookie in production, with a 7-day expiry.
- Mutations check the `Origin` header to block CSRF.
- Tenant isolation: the `restaurantId` comes from the session. There's a test proving that
  restaurant A can't read restaurant B's calls, menu or findings.
- Provider secrets are encrypted at rest (AES-256-GCM with the `SECRET_ENC_KEY` env var) or
  stored as a hash when only a comparison is needed.
- Logs never include secrets, cookies or full headers.
- Stretch goal after phase 5: Postgres row-level security as a second layer.

## 8. Environment variables

`DATABASE_URL` (pooled), `DIRECT_URL` (direct, for migrations), `SESSION_SECRET`, `SECRET_ENC_KEY`, `WEB_ORIGIN`, `PORT`, `VAPI_PRIVATE_KEY`
(server only), `VITE_VAPI_PUBLIC_KEY`, `VITE_VAPI_ASSISTANT_ID`, `PUBLIC_API_URL` (the tunnel or
Render URL), `VOICE_DAILY_BUDGET_USD` (default 1).
