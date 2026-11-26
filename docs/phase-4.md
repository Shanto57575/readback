# Phase 4: Live Vapi + the Bangla ordering experiment

**Goal:**
- Connect a real Vapi assistant through browser web calls.
- Replace the hand-written fixtures with captured payloads.
- Add reconciliation and cost guardrails.
- Run a small, honest experiment on Bangla and Banglish ordering.

**Accounts needed:** Vapi (free credit). **Estimated time:** 5–7 evenings.

**Budget:** expect $5 of credit, which is roughly 40–60 minutes of calls. Plan for about 25 short
calls of 1–2 minutes. Use chat or text testing in the Vapi dashboard to iterate on the prompt
before spending voice minutes. Never enable auto-reload.

## Part A: Connect Vapi

1. **Tunnel.**
   - Vapi rejects localhost. Run `cloudflared tunnel --url http://localhost:3000` (no account
     needed) or `ngrok http 3000`.
   - Put the public URL in `PUBLIC_API_URL`. The free URL changes on every run.
2. **Assistant setup** (dashboard first; use the API only where it's verified):
   - System prompt: an order-taker for Dhaka Burger House. It must:
     - read the order back in full, including the total, before submitting
     - ask for any missing required modifier (size)
     - call `submit_order` only after the customer confirms
     - if the tool returns "Not submitted…", fix the order with the customer and retry
     - reply in the customer's language
   - Include the menu (names, aliases, prices) in the prompt. A 12-item menu is small enough.
   - **Tool `submit_order`:** `type: "function"`, with parameters as a JSON Schema for
     `ExtractedOrder` (`lines[{name, quantity, modifiers[]}]`, optional `customerName`) and
     `server.url = {PUBLIC_API_URL}/api/vapi/{connectionId}/tools`.
   - **Server URL** for messages: `{PUBLIC_API_URL}/api/webhooks/vapi/{connectionId}`.
     - Enable at least `end-of-call-report`, `status-update` and `tool-calls` in
       `serverMessages`.
     - **VERIFY** the default list in the dashboard or docs.
   - **Auth:** create a Custom Credential (a Bearer token, or HMAC) in the Vapi dashboard and
     attach it to the server and tool URLs. Store the same secret on the connection.
     - **VERIFY** which HMAC string Vapi signs and record it.
     - Orgs created on or after 2026-09-23 need a credential or `server.headers` for inline
       assistants.
   - **Analysis plan** (`analysisPlan`):
     - `summaryPrompt`: "Summarize the call in English in 2 sentences."
     - `structuredDataSchema` (JSON Schema) with `requestedOrder` (the final order the
       *customer* asked for, ignoring the agent's read-back), `confirmedOrder` (what the
       *agent read back* and the customer accepted), `confirmedTotal` (number or null),
       `customerLanguage` ("bn" \| "en" \| "mixed" \| "other"), and `orderPlaced` (bool).
     - `structuredDataPrompt` explains the difference between requested and confirmed, and
       says to keep item names as spoken.
     - Vapi now recommends Structured Outputs. If you configure those in the dashboard, the
       processor already prefers `artifact.structuredOutputs`.
   - **Retries:** set `server.backoffPlan` (`type: "exponential"`, `maxRetries` about 5).
     **VERIFY** that it can be set through the API or dashboard.
   - A short max call duration, e.g. 180 s, to protect credit. **VERIFY** the field name.
3. **Web-call button.**
   - In the dashboard header, add **"Place a test order"**, which uses `@vapi-ai/web`:
     `new Vapi(VITE_VAPI_PUBLIC_KEY).start(VITE_VAPI_ASSISTANT_ID)`.
   - Show the call state from the `call-start` and `call-end` events, and a live volume meter
     from `volume-level`.
   - Restrict the public key's Allowed Origins to your dev and production origins, and its
     Allowed Assistants to this one. The private key stays server-only.
4. **Cost guardrails.**
   - Before starting a web call, the web app calls `GET /api/voice/budget`.
   - If today's `DailySpend` is at or above `VOICE_DAILY_BUDGET_USD`, the button is disabled.
   - The processor adds each call's `cost` to `DailySpend`.
5. **Reconciliation** (`processing/reconcile.ts`):
   - Every 15 minutes, and from a `pnpm reconcile` script, call
     `GET https://api.vapi.ai/call?assistantId=…&createdAtGt=<last sync>` with
     `Authorization: Bearer VAPI_PRIVATE_KEY`.
   - For each ended call with no `Call` row, or with no end-of-call data, feed it through the
     processor as a synthetic event with dedup key `reconcile:<callId>`.
   - **VERIFY** that the Call object from `GET /call` has the same fields you read from the
     report (artifact, analysis). If not, map them in the adapter.
   - Run reconciliation at least daily. Vapi's free tier keeps raw data for only 14 days.
6. **Capture real fixtures.**
   - Make 3 English calls: a clean order, a changed quantity, and an unknown item.
   - Save the raw payloads, with secrets and personal data removed, into
     `test/fixtures/vapi/captured/`.
   - Update the adapter to match reality, and make the tests run on the captured payloads.
   - Record every confirmed or corrected field in `docs/verification-log.md`.

## Part B: The Bangla / Banglish ordering experiment

**Question:** for phone-style restaurant ordering in Bangla and Banglish through Vapi, which
transcriber setting gives correct orders, and where does it fail?

**What the research says (none of it proven for this use case):**
- Deepgram supports monolingual Bengali in the Nova family.
- Deepgram's code-switching `multi` mode is documented as covering 10 languages, Hindi but not
  Bengali. A newer changelog claims 55 languages, so treat it as unknown.
- Gladia lists Bengali with code-switching.
- ElevenLabs Flash v2.5 has no Bengali voice. Its v3/v4 models do, but with more latency.

**Protocol (small, honest, repeatable):**
1. **Configs:** test 2–3 transcriber setups, each labelled and stored on `Call.transcriberConfig`:
   - **T1:** Deepgram Nova-3, `language: bn`
   - **T2:** Deepgram, `language: multi`
   - **T3:** Gladia with automatic language detection or code-switching, if it's available in
     your Vapi dashboard
   - **VERIFY** which of these the Vapi dashboard actually offers.
   - Use one Bengali-capable voice for all of them. Note its latency subjectively and record
     which voice it was. Keep the LLM and prompt fixed.
2. **Scripts:** write 6 order scripts in `docs/experiment/scripts.md`:
   - 2 in pure Bangla
   - 2 in Banglish (e.g. "duita chicken burger, ekta large coke, no onion")
   - 1 in English
   - 1 with a mid-call change ("na, tinta koro")
   - Each script has a known correct final order.
3. **Calls:** for each config, make each Bangla and Banglish script call once. That's about 12–18
   calls of around 1 minute each. Record the script ID in the call metadata or in a manual
   mapping file.
4. **Measure per call:**
   - Was the final ticket correct? (yes/no, against the script)
   - Number of item or quantity errors
   - Did the read-back happen?
   - Was the language detected correctly?
   - A subjective transcript quality rating from 1 to 3
   - Rough latency feel
   - Don't compute WER. Twenty calls are too few to make it meaningful.
5. **Results:** add a `/experiment` page (or a markdown table in the repo) with results per
   config, 3–5 transcript excerpts showing typical failures, and clear caveats: one speaker, a
   tiny sample, browser audio rather than real phone lines, and results dated November 2026.
6. **Readback's own contribution:** count how many of the wrong orders Readback caught, using its
   findings, and how many it missed. This links the experiment to the product.

## Definition of done

- [ ] A real browser call creates a ticket through the tool and shows up in the dashboard with
      its findings
- [ ] Tests run on captured payloads; the verification log is filled in
- [ ] Reconciliation recovers a call when the webhook URL is deliberately wrong (test it once)
- [ ] The budget guard blocks calls past the limit
- [ ] The experiment is done and its results are written up, including the failures

## Out of scope

Phone numbers, Retell, voice simulation automation, deployment.

## Self-check questions (answer without AI)

1. Why are "requested" and "confirmed" extracted separately, and what failure does that catch?
2. Vapi doesn't retry by default. What two things protect you from losing a call?
3. Why is the public key safe in the browser but not the private key?
4. What can and can't your experiment prove, given about 20 calls and one speaker?
5. If T2 (`multi`) fails on Banglish, what would you try next, and what would it cost?
