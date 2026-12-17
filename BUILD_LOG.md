# Build log

One entry per day of the six-day window. Assumptions taken without asking (the brief closes the channel for questions) are logged under the day they were made.

## Day 1 — 2026-12-16
**Hours worked:** 0
**Shipped today:** Nothing. The assignment had just arrived; no build work this day.
**Learned:** —
**Stuck on:** —
**Tomorrow:** Read the brief end to end, create the repo, get CI and a deployment live before writing features.

## Day 2 — 2026-12-17
**Hours worked:** 1
**Shipped today:** Repo, CI (lint, type-check, tests, build) green from the first commit. Read every provider's pricing page and built a 21-model catalogue across OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq and Together, with cache and batch prices and a dated source per number; PRICING_SOURCES.md and MODEL_TIERS.md are generated from it with a drift test. Deterministic cost engine with the five levers in a fixed order. Multi-line form with validation and reload persistence, the plain-English intake with zod validation and fallbacks, the results page, public /r/[id] reports with generated OG/Twitter images, lead capture, rate limits and the daily spend cap. 40 tests. Live on Vercel; Supabase wired up. Built with Claude Code; I reviewed and steered each step (details in RETRO.md).
**Learned:** Prices have moved a long way from what any model "remembers": every provider's lineup and cache rules were different from what I expected, so fetching each page was not optional. A randomized invariant test (savings must sum to the total, every lever ≥ 0) found a real bug on the first run: Mistral's batch discount doesn't stack with caching, so batching a prompt-heavy request cost *more*. The engine now only applies a lever when it saves money.
**Stuck on:** No single leaderboard covers every model per task: LMArena returned 403 and the SWE-bench table didn't render. Settled on the Artificial Analysis Intelligence Index plus per-difficulty thresholds, and wrote the judgment down in MODEL_TIERS.md.
**Tomorrow:** Deploy to the live URL with Supabase and Resend wired up; choose the intake model and test the prompt against real descriptions; send the three conversation requests.

Assumptions made today:
- **Product name:** Rightsize. "Rightsizing" is the word FinOps people already use for cutting cloud spend to what a workload needs.
- **Build-log window:** six entries, 16–21 Dec; 16 Dec had no build work.
- **Stack:** Next.js 16 + TypeScript + Tailwind on Vercel; Supabase for storage; Resend for email (reasons in ARCHITECTURE.md).
- **Providers:** DeepSeek lists only two current API models, so it has no separate mid tier. Open-weight coverage is gpt-oss on Groq plus Kimi K3.1 Pro, GLM-5.3 Flash and Qwen3.5 9B on Together.
- **DeepSeek prices:** peak rates (off-peak is half). Conservative for recommendations; noted on the page.
- **Quality tiers:** Artificial Analysis Intelligence Index with stricter thresholds for code and agentic tasks; unscored models are priced but never recommended.
- **Routing split:** 30% of requests to the cheapest Basic-tier model, adjustable, never for "must stay frontier" lines.
- **Cache hit rate:** 80%, adjustable; misses pay the provider's write premium.
- **Current spend:** includes caching the provider does automatically; assumes no batch or opt-in caching today.
- **Currency:** USD, no tax lines.
- **Intake model:** gpt-oss-120b on Groq. DeepSeek was the first choice on price, but I could not get through its sign-up; Groq has a free tier and an OpenAI-compatible API, and the spend cap still counts every call at Groq's list price.
- **Daily LLM cap:** $4, below the $5 ceiling to leave room for token-estimate error; the code clamps any setting to $5.

## Day 3 — 2026-12-18

## Day 4 — 2026-12-19

## Day 5 — 2026-12-20

## Day 6 — 2026-12-21
