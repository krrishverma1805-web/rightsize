# Architecture

## System diagram

```mermaid
flowchart LR
  subgraph Browser
    A[Plain-English box] -->|POST /api/intake| I
    F[Workload form<br/>localStorage draft] -->|Calculate| E1[Cost engine<br/>pure TS]
    E1 --> R[Results view]
    R -->|POST /api/reports| S
    R -->|POST /api/leads| L
  end

  subgraph "Next.js on Vercel (server)"
    I[Intake route] --> RL1{Rate limit<br/>per IP}
    RL1 --> CAP{Reserve worst-case<br/>cost vs daily cap}
    CAP --> LLM[(LLM provider<br/>OpenAI-compatible)]
    LLM --> V[zod validation]
    V -->|valid lines| A
    V -.->|invalid / timeout / cap| FB[Plain-language error<br/>→ manual form]

    S[Reports route] --> E2[Cost engine<br/>same code, recomputed]
    E2 --> DB
    L[Leads route] --> RL2{Rate limit<br/>per IP}
    RL2 --> DB
    L --> M[Resend email<br/>with report link]

    P["/r/[id] page"] --> C[use cache<br/>immutable report]
    C --> DB
    OG["/r/[id]/opengraph-image"] --> C
  end

  DB[(Supabase Postgres<br/>reports · leads · rate_limits · llm_spend)]
  CAT[[src/data/models.ts<br/>price + tier catalogue]] -.-> E1 & E2 & V
  CAT -.->|npm run docs:generate| DOCS[PRICING_SOURCES.md<br/>MODEL_TIERS.md]
```

## Data flow: from a sentence to a shared report

1. **Describe.** The visitor types a description. The browser posts it to `/api/intake`. The server checks the length (≤ 2,000 chars), the per-IP limits (3/minute, 20/day), and reserves the call's worst-case cost against today's cap before sending anything to the model.
2. **Parse.** One `chat/completions` call in JSON mode. The reply is parsed and validated with zod against a schema whose `modelId` enum is the price catalogue itself. Invalid output, a timeout, an upstream error or a reached cap all end the same way: a plain-language message and the manual form, with the description kept. The reservation is settled to the real token usage (or kept in full if usage never came back).
3. **Review.** The extracted lines are dropped into the normal form. Each value the model guessed carries an "AI guess" badge until the visitor edits it. Nothing is priced yet.
4. **Calculate.** Only when every line validates can the visitor press Calculate. The cost engine runs in the browser: same input, same output, no network.
5. **Save and share.** The browser posts the workload to `/api/reports`. The server validates it again, **recomputes the result with the same engine** (it never trusts numbers from the browser), stores `{workload, result}` under a 10-character random id, and returns the id. Contact details are not part of this record.
6. **Public page.** `/r/[id]` reads the report through a `"use cache"` function (reports never change, so they cache indefinitely), renders the same `Results` component, and emits Open Graph and `summary_large_image` Twitter tags. `/r/[id]/opengraph-image` and `/twitter-image` draw a 1200×630 PNG with the annual saving.
7. **Lead.** If the visitor leaves an email, `/api/leads` rate-limits it (5 per 10 minutes, 20/day per IP), drops honeypot submissions, stores the lead in a separate table keyed by report id, and sends a Resend email linking to the public report.

## The cost engine

Pure functions in `src/lib/engine/` over one data file, `src/data/models.ts`.

- `pricing.ts` turns *(line, model, caching on/off, batch share)* into dollars, handling cache write premiums and read prices, long-context rates, and whether batch and cache discounts stack for that provider.
- `tiers.ts` maps a model's public benchmark score to a tier per task type.
- `optimize.ts` runs the lever pipeline:

| Step | Lever | Why it is in this position |
| --- | --- | --- |
| 0 | Today | Current model, plus caching the provider applies automatically (OpenAI, Gemini, DeepSeek), because the team already gets that discount |
| 1 | Downgrade | Changes the unit price every later lever multiplies, so it must come first. Only to models that meet the line's tier, only if cheaper |
| 2 | Caching | Priced on the model that will actually run, so we never claim caching savings on a model we just replaced |
| 3 | Batch | On the deferrable share. Skipped where it doesn't stack with caching and would cost more |
| 4 | Routing | A share of requests (default 30%) to the cheapest Basic-tier model, on what is left after 1–3. Never on "must stay frontier" lines |
| 5 | Committed capacity | Meterline's flat 20% off list, applied last and shown separately because it isn't the customer's lever |

Each stage is rounded to whole cents, and each lever's saving is the difference between neighbouring stages. The savings therefore sum to *today − optimised* exactly, which a randomized test checks on 500 workloads.

## Why this stack

- **Next.js 16 (App Router) + React + TypeScript.** One deployable holds the static landing page, the three API routes that must stay server-side (the LLM key, the database key and the email key never reach the browser), the dynamic share page and the OG image route. React Server Components render the public report with zero client JS for the report itself. The engine is shared verbatim between browser and server, which is what makes "recompute on save" cheap to guarantee.
- **TypeScript everywhere.** The engine's types (`Model`, `WorkloadLine`, `LineResult`) are the contract between the catalogue, the engine, the form, the API and the stored JSON. zod schemas derive from the same enums.
- **Tailwind CSS, no component kit.** The UI is a form, some cards and one bar chart; a kit would cost more bundle than it saves. The chart is plain HTML bars, because a chart library on the critical path hurts the mobile Lighthouse score for no gain.
- **Supabase (Postgres).** A real database for leads, plus two things a serverless app needs and can't keep in memory: rate-limit counters and the daily spend counter, both updated atomically in SQL functions.
- **Resend** over its HTTP API: one `fetch`, no SDK.
- **Vercel** for zero-config Next.js hosting, preview deployments and the production URL.

## Keeping LLM cost and latency bounded

| Control | Value | Where |
| --- | --- | --- |
| One call per intake, no retries | — | `src/lib/intake/run.ts` |
| Input length | 2,000 chars, checked on the server; request body ≤ 8 KB | `schema.ts`, `api/intake/route.ts` |
| Output length | `max_tokens` 1,500 | `run.ts` |
| Timeout | 15 s server, 25 s browser | `run.ts`, `IntakeBox.tsx` |
| Rate limit | 3/minute and 20/day per hashed IP | `request.ts` |
| Daily cap | `LLM_DAILY_CAP_USD`, default **$4**, clamped to at most **$5** in code | `env.ts` |

**How the cap is counted.** Before each call, the server computes the worst case: prompt characters ÷ 3 (a pessimistic chars-per-token ratio) as input tokens plus the full 1,500 output tokens, priced from the catalogue entry of the intake model. That amount is reserved in `llm_spend` for the current UTC day by a Postgres function that locks the row, so concurrent requests can't both slip under the cap. After the call the reservation is replaced by the real cost from the provider's `usage` field. If usage never arrives (timeout, network error), the full reservation stays, because the provider may still have billed.

**What a visitor sees when the cap is hit.** The model is not called. The plain-English box shows: *"Today's budget for the AI intake is used up (we cap it at $4 a day to keep the tool free). It resets at 00:00 UTC. Your description is kept; you can fill in the form below instead."* The form, engine, results, share links and email all keep working.

**Fail closed.** If the database is unreachable, the spend counter can't be checked, so the intake refuses rather than calling the model. With `INTAKE_ENABLED=false` or no key, the intake box says it is off and everything else works.

As a second line of defence, set a hard monthly budget on the provider account itself.

**Latency.** The engine runs in the browser in under a millisecond, so the report appears instantly; only the optional intake waits on a model. Public reports are served from cache after first view.

## Handling 10,000 reports a day

10,000/day is about 7 a minute on average, perhaps 100 a minute at a launch spike. The engine, page rendering and Postgres are nowhere near their limits at that volume. What would change:

1. **The intake cap is the first thing to break.** At 10,000 reports a day, perhaps 30–50% use the intake. On gpt-oss-120b via Groq, priced at list, a call costs about $0.001 typically and $0.002 at worst, so that is $3–$10/day, at or over the $5 rule. Options, in order: cache identical descriptions (hash → validated output) since many visitors paste the example; move to the cheapest model that still passes the intake tests; then raise the cap deliberately as a paid acquisition cost (it is cheaper than ads).
2. **Rate limiting and spend counting off Postgres.** Every intake and lead does 2–3 writes to small hot rows. I'd move both counters to Redis (Upstash) with atomic `INCRBYFLOAT`, and keep Postgres for reports and leads only.
3. **Reports table growth.** ~3.6M rows a year of ~5 KB JSON is fine for Postgres. Add a `created_at` index for analytics and a retention policy for reports nobody has opened in a year.
4. **OG image generation** is CPU-heavy. Images are deterministic per report id, so I'd cache them at the CDN with a long `Cache-Control` and pre-render on save.
5. **Email** moves to a queue (Vercel Queues or a Supabase job) so a Resend slowdown never blocks a request, with retries and bounce handling.
6. **Observability.** Structured logs for intake outcomes (ok / invalid / timeout / cap) and a daily spend dashboard, alerting at 80% of the cap.
7. **Price freshness.** At that scale prices changing silently is the main correctness risk. A scheduled job would diff provider pricing pages and open a PR to `models.ts`; the docs drift test already forces the documents to follow.
