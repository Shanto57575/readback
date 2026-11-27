# Phase 2: Vapi ingestion + `submit_order` tool

**Goal:**
- Receive Vapi webhooks safely.
- Build the three order snapshots and run the verifier.
- Implement the in-call `submit_order` tool that validates against the menu and creates mock
  kitchen tickets.

Everything here is tested with **fixture payloads**, so no Vapi account is needed yet.

**Estimated time:** 4–6 evenings.

## Vapi facts this phase relies on (from the research; VERIFY when marked)

- Every server message is a `POST` with body `{ "message": { "type": "...", ... } }`. The event
  type is at `message.type`.
- Relevant types:
  - `end-of-call-report`: final data
  - `status-update`: statuses `scheduled`, `queued`, `ringing`, `in-progress`, `forwarding`,
    `ended`
  - `tool-calls`: needs a response
- The end-of-call report and the final status update can arrive in either order. Don't depend on
  the order.
- End-of-call report fields seen in the docs:
  - Top level: `endedReason`, `startedAt`, `endedAt`, `cost`.
  - Under `artifact`: `transcript`, `messages`, `recording` (preferred over the deprecated
    `recordingUrl`), `structuredOutputs`.
  - Under `analysis`: `summary`, `structuredData`, `successEvaluation`.
  - Also present: `call` (with `id`), `customer`, `assistant`.
  - **VERIFY:** the exact nesting of `call.id`, the `artifact.messages` shape, and whether
    `durationSeconds` is present.
- `tool-calls` request: `message.toolCallList[]` with
  `{ id, type: "function", function: { name, arguments } }`.
  - **VERIFY:** whether `arguments` is an object or a JSON string. Handle both.
- `tool-calls` response: HTTP 200 with `{ "results": [ { "toolCallId": "<id>", "result": "<string>" } ] }`,
  or `"error": "<string>"` instead of `result`. Values must be flat strings.
- Retries are off by default, so reconciliation is needed (phase 4).

## Tasks

1. **Prisma models:** `ProviderConnection`, `WebhookEvent`, `Call`, `OrderSnapshot`,
   `KitchenTicket`, `Finding`, `DailySpend` (architecture section 3).
2. **Connection setup route:** `POST /api/connections/vapi` creates a connection for the
   restaurant and returns the webhook and tool URLs plus a generated secret, shown once.
3. **Raw body:** mount `express.raw({ type: "application/json" })` only on `/api/webhooks/*` and
   `/api/vapi/*/tools`.
4. **`VapiAdapter`** (`vapi/adapter.ts`):
   - `verifyRequest`: a bearer or `x-vapi-secret` constant-time compare, or HMAC (architecture
     section 6).
   - `dedupKey`: `${type}:${callId}`.
   - `normalize`: returns `NormalizedCall` with providerCallId, status, timestamps, endedReason,
     cost, transcript, summary, detected language (if present; VERIFY the field), structured
     data, and raw.
5. **Webhook route** `POST /api/webhooks/vapi/:connectionId`: implement the flow in architecture
   section 6. Unknown connection gets 404, bad auth gets 401, duplicate gets 200, success gets
   200 in under 100 ms.
6. **Processor** (`processing/processEvent.ts`):
   - Upsert the `Call`, refusing to update a call owned by another restaurant.
   - On `end-of-call-report`, build the snapshots:
     - **requested:** from `analysis.structuredData.requestedOrder` (or from
       `artifact.structuredOutputs` if configured), shape `ExtractedOrder`.
     - **confirmed:** from `analysis.structuredData.confirmedOrder`, plus
       `confirmedTotal` mapped to `statedTotal`.
     - **sent:** from the `KitchenTicket` created by the tool for this call, if one exists.
   - The structured-data schema itself is configured in phase 4. Here, fixtures supply it.
   - Load the restaurant menu, call `verifyCall`, and replace this call's findings in one
     transaction.
   - Mark the event `processedAt`; on error, store `error` and leave it for retry.
   - Add a startup and 5-minute retry loop for unprocessed events.
7. **`submit_order` tool** `POST /api/vapi/:connectionId/tools`:
   - Verify the request.
   - For each tool call named `submit_order`, parse its arguments with Zod (`ExtractedOrder`
     plus an optional `customerName`) and run `resolveOrder`.
   - **If there are high or medium findings**, don't create a ticket. Return a short corrective
     result string for the agent, for example:
     `"Not submitted. 'Pizza' is not on the menu. Coke needs a size: small, medium or large."`
     This is prevention during the call.
   - **Otherwise**, create a `KitchenTicket` with
     `idempotencyKey = providerCallId + ":" + toolCallId` so a duplicate tool call doesn't
     create a second ticket. Return `"Order submitted. Total 590 BDT. Ticket #<shortId>."`
   - Respond in under 2 seconds. Unknown tool names get an `error` result.
8. **Read API** (tenant-scoped, paginated with `?cursor=&limit=`):
   - `GET /api/calls`
   - `GET /api/calls/:id`, which includes the three snapshots, findings, ticket and transcript
   - `GET /api/findings?status=open`
   - `PATCH /api/findings/:id` sets `reviewStatus`
   - `GET /api/tickets`
   - `PATCH /api/tickets/:id` sets `status`
9. **Dev replay script:** `pnpm replay <fixture.json>` POSTs a fixture to the local webhook with
   valid auth. Phase 3's demo mode reuses it.

## Fixtures (`apps/api/test/fixtures/vapi/`)

Hand-write **skeleton** payloads using only the field names listed above, and mark them
`"_fixture": "hand-written, replace with captured payload in phase 4"`. At minimum:
- `status-update` (in-progress, then ended)
- a clean end-of-call report
- an end-of-call report where confirmed ≠ requested
- a `tool-calls` request with a valid order
- a `tool-calls` request with an invalid order
- a duplicate of the clean report

## Tests

- **Auth:** valid, invalid and missing secret; HMAC valid, wrong and stale timestamp.
- **Dedup:** the same report twice gives one call and one set of findings.
- **Order independence:** status `ended` before or after the report gives the same final state.
- **Tool:** a valid order creates one ticket; replaying the same tool call creates no duplicate;
  an invalid order returns a corrective string and creates no ticket; the response format exactly
  matches `{results:[{toolCallId,result}]}`.
- **End-to-end:** tool call, then end-of-call report, gives a call with the sent snapshot taken
  from the ticket and correct findings. For example, if the quantity changed after submit, you
  get `SENT_DIFFERS_FROM_CONFIRMED`.
- **Isolation:** connection A's secret can't write into restaurant B.
- **Processing failure:** the event keeps an `error`, and a retry succeeds after the fix.

## Definition of done

- [x] All tests are green, and `pnpm replay` works against the local API
- [x] The webhook returns 200 before processing finishes (proven by a test or a log timing)
- [x] Every assumption about the payload is listed in `docs/verification-log.md` as "to confirm
      in phase 4"

## Out of scope

UI, live Vapi, reconciliation, deployment.

## Self-check questions (answer without AI)

1. Why store the raw event *before* processing it?
2. What does the unique constraint on `(connectionId, dedupKey)` protect against, concretely?
3. Why does the tool validate *during* the call when the verifier also runs after it?
4. Why is the ticket idempotency key `callId + toolCallId` and not just `callId`?
5. What breaks if you respond to the webhook only after processing finishes?
