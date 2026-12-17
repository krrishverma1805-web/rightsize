# Tests

40 automated tests in 6 files, all under `tests/`, run with [Vitest](https://vitest.dev). No network, no database and no API key are needed: the LLM endpoint is a mocked `fetch` and storage is the in-memory store.

## How to run

```bash
npm ci
npm test              # all tests, once
npx vitest run tests/engine.test.ts   # one file
npm run test:watch    # re-run on save
```

CI (`.github/workflows/ci.yml`) runs `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` on every push to `main`.

## Cost engine: `tests/engine.test.ts` (12 tests)

| Test | What it proves |
| --- | --- |
| matches a hand calculation for one line | 100K × (2,000 × $2 + 500 × $10) / 1M = $900.00 on Claude Sonnet 5.5, in cents |
| sums two independent lines | A second line on GPT-6.3 Astra ($1,680) adds to $2,580 total |
| switches to long-context rates above the threshold | Haiku 5.5 requests over 100K tokens use the $0.50 / $2.50 rates |
| charges the cache write premium on misses, not a flat discount | Prefix cost = hit × read + miss × input × 1.25, checked to the cent |
| does not stack batch and cache discounts where the provider says they don't | Groq batch bills the whole prompt at the batch rate |
| never claims automatic caching as a new saving | OpenAI caches automatically, so the caching lever is 0 for a team already on it |
| moves a classification job off a frontier model to the cheapest qualifying one | Astra → Haiku 5.5 for "cheapest that works" tagging, with the price tie broken by score |
| keeps a model that is already the cheapest at the required tier | No downgrade invented when none is cheaper |
| never recommends a model without a published score | An unscored, near-free model is neither recommended nor a routing target |
| does not route away from a frontier requirement | Routing is 0 for "must stay frontier" lines |
| says so honestly when there is little to save | Under $50/month flips `efficient` and keeps the Meterline pitch off |
| **lever savings sum to today minus optimised, to the cent, for 500 random workloads** | **The no-double-counting invariant.** For random lines across every model, task and quality setting, each lever's saving is ≥ 0, the five savings sum exactly to (today − with Meterline), the four self-serve savings sum exactly to (today − optimised), every downgrade target meets the line's tier and every routing target is at least Basic |

## Validating LLM output: `tests/intake.test.ts` (14 tests)

| Test | What it proves |
| --- | --- |
| accepts output that matches the schema, with or without a code fence | Valid JSON passes, and a ```json fence is tolerated |
| rejects a model id that is not in the priced catalogue | `gpt-4` fails at `lines.0.modelId`; nothing unpriced reaches the engine |
| rejects prose instead of JSON | "Sure! Here is…" fails as "not JSON" |
| rejects impossible numbers and unknown enum values | 0 requests, negative or fractional tokens, 140%, unknown task type, unknown inferred field |
| rejects an empty line list | At least one line is required |
| reports 'disabled' with AI turned off and never calls the model | `INTAKE_ENABLED=false` (or missing config) → manual form, no fetch |
| treats schema-invalid model output exactly like a failed call | Returns `invalid_output`; spend is settled to the real token usage |
| returns the validated lines on success | Hits `/chat/completions` with `response_format: json_object` |
| asks gpt-oss on Groq for short reasoning and caps completion tokens | Groq requests send `reasoning_effort: low` and `max_completion_tokens`, never `max_tokens` |
| falls back on a timeout and keeps the full reservation | A timeout returns `timeout` and the worst-case cost stays counted |
| refuses before calling the model once the daily cap would be exceeded | `cap_reached` with no fetch at all |
| rate limits one visitor without affecting another | 4th call in a minute from one IP is refused; another IP still works |
| rejects descriptions over the server-side length limit | 2,001 characters → `bad_request`, enforced on the server |
| drops anything that isn't part of the workload, such as an email, before it is stored | The workload schema strips unknown keys, so no email or company can reach a public report |

## Form: `tests/draft.test.ts` (5 tests)

| Test | What it proves |
| --- | --- |
| rejects blank, zero, negative and non-numeric values with a message per field | The field-level messages the form shows |
| rejects percentages over 100 and unknown models | Range and catalogue checks |
| accepts thousands separators and produces a workload only when every line is valid | "120,000" works; one invalid line blocks calculation |
| round-trips every field and added line through storage | What survives a page reload, including inferred-field marks |
| ignores corrupt storage instead of crashing | Bad localStorage data starts a fresh form |

## Data and documents: `tests/catalogue.test.ts` (3), `tests/docs.test.ts` (2)

| Test | What it proves |
| --- | --- |
| carries at least 18 models across all seven providers | Brief's coverage rule |
| covers flagship and smallest for every provider, and mid tier where one exists | Tier coverage per provider |
| has unique ids, positive prices and a dated https source for every model | No unsourced or nonsensical price |
| PRICING_SOURCES.md matches the catalogue the engine uses | The document can't drift from the code |
| MODEL_TIERS.md matches the tier table the engine uses | Same for tiers |

## Formatting: `tests/format.test.ts` (4 tests)

Currency, compact counts and sub-cent token prices render as the results page expects.
