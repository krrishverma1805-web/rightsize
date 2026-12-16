# Rightsize

**Your LLM bill, minus the models you don't need.**

Rightsize is a free web app for engineers and founders paying for LLM APIs. You describe your workload in plain English or fill in a short form, and it shows what you spend today, which cheaper models still meet your quality bar for each task, and how much prompt caching, batch pricing and routing would save, monthly and annually, on a report you can share. It was built for Meterline (a fictional company that sells committed-use LLM capacity), for whom it doubles as a lead-generation tool.

- **Live:** _deployment URL added here once live_
- **Demo video:** _link added on day 5_
- **Source of every price:** [PRICING_SOURCES.md](PRICING_SOURCES.md) · **Why each model is in its tier:** [MODEL_TIERS.md](MODEL_TIERS.md)

## Screenshots

| Report (desktop) | Report (phone) |
| --- | --- |
| ![Report with headline numbers, lever chart and per-line breakdown](docs/screenshots/report.png) | ![The same report at phone width](docs/screenshots/report-mobile.png) |

| Landing page | Link preview (generated per report) |
| --- | --- |
| ![Landing page with the plain-English box and form](docs/screenshots/landing.png) | ![Open Graph image showing the annual saving](docs/screenshots/og-image.png) |

## What it does

1. **Describe** the workload in a sentence, or fill the form directly. One workload can hold several lines (a support bot on one model, a nightly job on another).
2. **Review** what the AI extracted. Guessed values are marked "AI guess"; nothing is priced until you confirm.
3. **See** today's monthly spend, the optimised spend and the annual saving, a chart of what each lever contributes, a line-by-line change with a one-sentence reason, and the top three model options per line with their trade-offs.
4. **Share** the report's public URL, which unfurls into a preview card with the saving. Contact details are never on it.
5. **Save** it by email, or ask for price-drop alerts if your setup is already efficient. Large savings get offered a call with Meterline.

## Quick start

Requires Node 20.9+.

```bash
git clone https://github.com/krrishverma1805-web/rightsize.git
cd rightsize
npm install
cp .env.example .env.local
npm run dev
```

Every environment variable is optional locally: without a database the app uses an in-memory store, and without an LLM key the plain-English box says it is off while the form, engine, results and share pages all work.

```bash
npm run lint        # ESLint
npm run typecheck   # route types + tsc --noEmit
npm test            # 39 Vitest tests, see TESTS.md
npm run build       # production build
npm run docs:generate   # rewrite PRICING_SOURCES.md and MODEL_TIERS.md from src/data/models.ts
```

### Environment variables

| Variable | Needed for | Notes |
| --- | --- | --- |
| `INTAKE_ENABLED` | AI intake | `false` switches the AI off; everything else keeps working |
| `INTAKE_MODEL` | AI intake | A catalogue id from `src/data/models.ts` (e.g. `deepseek-flash`); its price drives the spend cap |
| `INTAKE_BASE_URL` | AI intake | Any OpenAI-compatible base URL for that model's provider |
| `INTAKE_API_KEY` | AI intake | Server-only. Never prefixed `NEXT_PUBLIC_` |
| `LLM_DAILY_CAP_USD` | AI intake | Default 4. Clamped in code to at most 5 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Reports, leads, rate limits, spend counter | Required in production; without them the server fails closed |
| `RESEND_API_KEY`, `EMAIL_FROM` | Report emails | Leads are still saved if email isn't configured |
| `NEXT_PUBLIC_SITE_URL` | Absolute links in emails and OG tags | Falls back to Vercel's production URL |
| `IP_HASH_SALT` | Rate limiting | IPs are hashed with it before they are stored |

### Deploy

1. Create a Supabase project and run [`supabase/migrations/20261217000000_init.sql`](supabase/migrations/20261217000000_init.sql) in its SQL editor (or `supabase db push`).
2. Create a Resend API key and verify a sending domain or address.
3. Import the GitHub repo into Vercel (framework preset: Next.js, no build settings to change), add the variables above, and deploy. Every push to `main` redeploys.
4. Set a hard monthly budget on the LLM provider account as a second line of defence behind the in-app daily cap.

## Decisions

1. **The engine runs in the browser, and again on the server.** Results appear the moment you press Calculate, with no network call and no spinner. When the report is saved, the server ignores the browser's numbers and recomputes from the workload with the same code, so a public report can't be forged with fake savings. The cost is running the engine twice, which takes under a millisecond.
2. **One public benchmark, honestly stretched, instead of a different source per task.** The Artificial Analysis Intelligence Index is the one leaderboard with a published score for almost every model we price (LMArena blocked our fetches; SWE-bench's table didn't render). Per-task tiers come from that one score and stricter thresholds for harder tasks. That is coarser than per-task benchmarks, but every placement is citable, and the judgment is written down in MODEL_TIERS.md. Models without a score are priced but never recommended.
3. **Automatic caching counts as money you already save.** OpenAI, Gemini and DeepSeek cache repeated prefixes without any code change, so a team on those models already gets the discount. Rightsize includes it in today's bill rather than claiming it as a new saving. The headline number is smaller and true.
4. **The daily cap reserves the worst case before every call.** Counting spend after a call lets concurrent requests overshoot. Reserving a pessimistic estimate (characters ÷ 3 for input, the full output limit) in a locked Postgres row means the cap can't be crossed, at the price of refusing slightly early near the limit. A timed-out call keeps its full reservation, because the provider may still bill it.
5. **Shared reports are snapshots, not live re-pricing.** A shared link always shows the numbers the author saw, with the date the prices were checked. Re-pricing on every view would keep numbers fresh but make a screenshot and its link disagree, which costs trust in exactly the place the tool is trying to earn it. Price-change alerts handle freshness for people who opt in.

## Project layout

```
src/data/models.ts        price + benchmark catalogue (the only place numbers live)
src/lib/engine/           pricing, tiers and the lever pipeline (pure functions)
src/lib/intake/           prompt, output schema and the guarded LLM call
src/lib/server/           store (Supabase / memory), rate limits, spend cap, email
src/components/           form, intake box, results, lever chart, lead form
src/app/                  landing page, /r/[id] public report, OG images, API routes
supabase/migrations/      database schema and SQL functions
tests/                    Vitest suites (see TESTS.md)
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the system diagram, data flow, lever order and cost controls.
