# Verification log

Claude Code fills this in whenever a doc says **VERIFY**. Use one row per fact, and never delete
a row; add a correction instead.

| Date | Phase | Fact / assumption | How verified (doc URL, captured payload, test) | Result | Code changed? |
|---|---|---|---|---|---|
| | 0 | Prisma version + setup style (Prisma 7 config, driver adapter) | | | |
| | 2 | Location of call id in Vapi payloads (`message.call.id`?) | | | |
| | 2 | `tool-calls` `function.arguments`: object or JSON string? | | | |
| | 2 | `artifact.messages` shape; whether `durationSeconds` is present | | | |
| | 2 | Where the detected language appears in the payload (if it does) | | | |
| | 4 | Default `serverMessages` list | | | |
| | 4 | HMAC signing string: `{timestamp}.{body}` or the bare body | | | |
| | 4 | Whether `server.backoffPlan` can be set via the API or dashboard | | | |
| | 4 | Field name for max call duration | | | |
| | 4 | Whether the `GET /call` object has the same artifact/analysis fields as the report | | | |
| | 4 | Transcribers and Bengali voices actually available in the Vapi dashboard | | | |
| | 4 | Actual free credit amount shown after signup | | | |
| | 5 | Which Neon URL Prisma needs for migrations vs runtime | | | |
| | 5 | Whether the Vercel rewrite keeps the session cookie working | | | |
