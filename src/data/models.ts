import type { Model, ProviderId } from "@/lib/engine/types";

/**
 * The priced model catalogue.
 *
 * Every number below was read from the provider's own pricing page on the
 * `checked` date; nothing is filled in from memory. Where a page states a rule
 * rather than a number (e.g. "batch is 50% off", "cached tokens are 10% of
 * input"), the number is derived from that rule and the note says so.
 *
 * PRICING_SOURCES.md and MODEL_TIERS.md are generated from this file
 * (`npm run docs:generate`), and a test fails if they drift apart.
 */

export const PRICES_CHECKED = "2026-12-17";

export const PROVIDER_NAMES: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (open-weight)",
  together: "Together AI (open-weight)",
};

const AA_LEADERBOARD = "https://artificialanalysis.ai/leaderboards/models";

const OPENAI = {
  pricing: "https://developers.openai.com/api/docs/pricing",
  caching: "https://developers.openai.com/api/docs/guides/prompt-caching",
  batch: "https://developers.openai.com/api/docs/pricing",
};
const ANTHROPIC = {
  pricing: "https://platform.claude.com/docs/en/about-claude/pricing",
  caching: "https://platform.claude.com/docs/en/about-claude/pricing",
  batch: "https://platform.claude.com/docs/en/about-claude/pricing",
};
const GOOGLE = {
  pricing: "https://aistudio.google.com/docs/pricing",
  caching: "https://aistudio.google.com/docs/caching",
  batch: "https://aistudio.google.com/docs/batch-api",
};
const MISTRAL = {
  pricing: "https://docs.mistral.ai/inference/pricing",
  caching: "https://docs.mistral.ai/inference/conversations/advanced/prompt-caching",
  batch: "https://docs.mistral.ai/capabilities/batch/",
};
const DEEPSEEK = {
  pricing: "https://api-docs.deepseek.com/quick_start/pricing",
  caching: "https://api-docs.deepseek.com/guides/kv_cache",
};
const GROQ = {
  pricing: "https://console.groq.com/docs/models",
  caching: "https://console.groq.com/docs/prompt-caching",
  batch: "https://console.groq.com/docs/batch",
};
const TOGETHER = {
  pricing: "https://docs.together.ai/docs/serverless/models",
  batch: "https://docs.together.ai/docs/batch-inference",
};

const OPENAI_CACHE_NOTE =
  "Caching is on by default; from GPT-5.6 on, cache writes cost 1.25x input (30-minute lifetime). Minimum cacheable prefix is 1,024 tokens.";
const OPENAI_LONG_NOTE =
  "Above 272K input tokens the long-context rates apply; this calculator applies them to the whole request.";
const DEEPSEEK_PEAK_NOTE =
  "Priced at DeepSeek's peak rates. Off-peak hours (all weekend, and weekdays outside 01:00–04:00 and 06:00–10:00 UTC) are half price.";
const MISTRAL_DERIVED_NOTE =
  "Batch prices derived from Mistral's stated 50% batch discount. We assume batch and cache discounts do not stack, because the docs do not say they do.";
const OPEN_WEIGHT_CACHE_NOTE =
  "The docs give a cached-input price but do not say whether caching needs opting in; we assume it is automatic, so no caching saving is claimed for teams already on this model.";

export const MODELS: Model[] = [
  // ---------------------------------------------------------------- OpenAI
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    apiId: "gpt-6.3-astra",
    role: "flagship",
    prices: { input: 8.0, output: 40.0 },
    cache: { read: 0.4, writeMultiplier: 1.25, automatic: true, minPrefixTokens: 1024 },
    batch: { input: 4.0, output: 20.0, cacheRead: 0.2 },
    longContext: { thresholdTokens: 272_000, input: 16.0, output: 60.0, cacheRead: 0.8 },
    intelligenceIndex: 64,
    indexLabel: "GPT-6.3 Astra Max",
    sources: { ...OPENAI, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [OPENAI_CACHE_NOTE, OPENAI_LONG_NOTE],
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    apiId: "gpt-6.2-sol",
    role: "mid",
    prices: { input: 2.0, output: 10.0 },
    cache: { read: 0.1, writeMultiplier: 1.25, automatic: true, minPrefixTokens: 1024 },
    batch: { input: 1.0, output: 5.0, cacheRead: 0.05 },
    longContext: { thresholdTokens: 272_000, input: 4.0, output: 15.0, cacheRead: 0.2 },
    intelligenceIndex: 57,
    indexLabel: "GPT-6.2 Sol Max",
    sources: { ...OPENAI, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [OPENAI_CACHE_NOTE, OPENAI_LONG_NOTE],
  },
  {
    id: "gpt-6.1-terra",
    provider: "openai",
    name: "GPT-6.1 Terra",
    apiId: "gpt-6.1-terra",
    role: "mid",
    prices: { input: 1.0, output: 5.0 },
    cache: { read: 0.05, writeMultiplier: 1.25, automatic: true, minPrefixTokens: 1024 },
    batch: { input: 0.5, output: 2.5, cacheRead: 0.025 },
    longContext: { thresholdTokens: 272_000, input: 2.0, output: 7.5, cacheRead: 0.1 },
    intelligenceIndex: 51,
    indexLabel: "GPT-6.1 Terra Max",
    sources: { ...OPENAI, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [OPENAI_CACHE_NOTE, OPENAI_LONG_NOTE],
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    apiId: "gpt-6-luna",
    role: "small",
    prices: { input: 0.1, output: 0.5 },
    cache: { read: 0.01, writeMultiplier: 1.25, automatic: true, minPrefixTokens: 1024 },
    batch: { input: 0.05, output: 0.25, cacheRead: 0.005 },
    longContext: { thresholdTokens: 272_000, input: 0.2, output: 0.75, cacheRead: 0.02 },
    intelligenceIndex: 28,
    indexLabel: "GPT-6 Luna Max",
    sources: { ...OPENAI, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [OPENAI_CACHE_NOTE, OPENAI_LONG_NOTE],
  },

  // ------------------------------------------------------------- Anthropic
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    apiId: "claude-fable-5-2",
    role: "flagship",
    prices: { input: 8.0, output: 40.0 },
    cache: { read: 0.2, writeMultiplier: 1.25, automatic: false },
    batch: { input: 4.0, output: 20.0, cacheRead: 0.1 },
    intelligenceIndex: 65,
    indexLabel: "Claude Fable 5.2 Max, Default Fallback",
    sources: { ...ANTHROPIC, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Caching needs cache_control breakpoints; 5-minute writes cost 1.25x input. Batch and caching discounts combine, so the batch cache-read price is half the standard one.",
    ],
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    apiId: "claude-opus-5-5",
    role: "mid",
    prices: { input: 4.0, output: 20.0 },
    cache: { read: 0.2, writeMultiplier: 1.25, automatic: false },
    batch: { input: 2.0, output: 10.0, cacheRead: 0.1 },
    intelligenceIndex: 59,
    indexLabel: "Claude Opus 5.5 Max, Default Fallback",
    sources: { ...ANTHROPIC, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Caching needs cache_control breakpoints; 5-minute writes cost 1.25x input. Batch cache-read price is half the standard one.",
    ],
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    apiId: "claude-sonnet-5-5",
    role: "mid",
    prices: { input: 2.0, output: 10.0 },
    cache: { read: 0.1, writeMultiplier: 1.25, automatic: false },
    batch: { input: 1.0, output: 5.0, cacheRead: 0.05 },
    intelligenceIndex: 55,
    indexLabel: "Claude Sonnet 5.5 Max, Default Fallback",
    sources: { ...ANTHROPIC, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Caching needs cache_control breakpoints; 5-minute writes cost 1.25x input. Batch cache-read price is half the standard one.",
    ],
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    apiId: "claude-haiku-5-5",
    role: "small",
    prices: { input: 0.1, output: 0.5 },
    cache: { read: 0.01, writeMultiplier: 1.25, automatic: false },
    batch: { input: 0.05, output: 0.25, cacheRead: 0.005 },
    longContext: { thresholdTokens: 100_000, input: 0.5, output: 2.5, cacheRead: 0.05 },
    intelligenceIndex: 37,
    indexLabel: "Claude Haiku 5.5 Max",
    sources: { ...ANTHROPIC, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Prompts over 100,000 tokens are billed at $0.50 / $2.50 per 1M.",
      "Caching needs cache_control breakpoints; 5-minute writes cost 1.25x input.",
    ],
  },

  // ---------------------------------------------------------------- Google
  {
    id: "gemini-4-carbon",
    provider: "google",
    name: "Gemini 4 Carbon",
    apiId: "gemini-4-carbon",
    role: "flagship",
    prices: { input: 4.0, output: 20.0 },
    cache: { read: 0.2, writeMultiplier: 1, automatic: true },
    batch: { input: 2.0, output: 10.0, cacheRead: 0.1 },
    intelligenceIndex: 60,
    indexLabel: "Gemini 4 Carbon High",
    sources: { ...GOOGLE, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Implicit caching only. From 2027-01-12 Google charges cache writes on Gemini 4 at 1.25x input; that change is not modelled yet.",
    ],
  },
  {
    id: "gemini-4-hydrogen",
    provider: "google",
    name: "Gemini 4 Hydrogen",
    apiId: "gemini-4-hydrogen",
    role: "mid",
    prices: { input: 1.5, output: 7.5 },
    cache: { read: 0.075, writeMultiplier: 1, automatic: true },
    batch: { input: 0.75, output: 3.75, cacheRead: 0.0375 },
    intelligenceIndex: 54,
    indexLabel: "Gemini 4 Hydrogen Xhigh",
    sources: { ...GOOGLE, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Implicit caching only. From 2027-01-12 Google charges cache writes on Gemini 4 at 1.25x input; that change is not modelled yet.",
    ],
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    apiId: "gemini-3.5-flash-lite",
    role: "small",
    prices: { input: 0.3, output: 2.5 },
    cache: { read: 0.03, writeMultiplier: 1, automatic: true },
    batch: { input: 0.15, output: 1.25, cacheRead: 0.015 },
    intelligenceIndex: 12,
    indexLabel: "Gemini 3.5 Flash-Lite",
    sources: { ...GOOGLE, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Implicit caching is on by default for Gemini 2.5 and newer. Explicit caching adds $1.00 per 1M tokens per hour of storage, which we do not model.",
    ],
  },

  // --------------------------------------------------------------- Mistral
  {
    id: "mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    apiId: "mistral-large-4-0",
    role: "flagship",
    prices: { input: 0.7, output: 2.1 },
    cache: { read: 0.07, writeMultiplier: 1, automatic: false },
    batch: { input: 0.35, output: 1.05, cacheRead: null },
    intelligenceIndex: 26,
    indexLabel: "Mistral Large 4 High",
    sources: { ...MISTRAL, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: ["Caching is opt-in through prompt_cache_key.", MISTRAL_DERIVED_NOTE],
  },
  {
    id: "mistral-small-4",
    provider: "mistral",
    name: "Mistral Small 4",
    apiId: "mistral-small-2603",
    role: "mid",
    prices: { input: 0.15, output: 0.6 },
    cache: { read: 0.015, writeMultiplier: 1, automatic: false },
    batch: { input: 0.075, output: 0.3, cacheRead: null },
    intelligenceIndex: 4,
    indexLabel: "Mistral Small 4 Reasoning",
    sources: { ...MISTRAL, benchmark: "https://artificialanalysis.ai/models/mistral-small-4" },
    checked: PRICES_CHECKED,
    notes: [
      "No cached price is listed; Mistral's caching doc says cached tokens are billed at 10% of input, so we use $0.015.",
      MISTRAL_DERIVED_NOTE,
    ],
  },
  {
    id: "ministral-3-3b",
    provider: "mistral",
    name: "Ministral 3 (3B)",
    apiId: "ministral-3b-2512",
    role: "small",
    prices: { input: 0.1, output: 0.1 },
    cache: { read: 0.01, writeMultiplier: 1, automatic: false },
    batch: { input: 0.05, output: 0.05, cacheRead: null },
    intelligenceIndex: null,
    indexLabel: null,
    sources: {
      pricing: "https://docs.mistral.ai/models/ministral-3-3b-25-12",
      caching: MISTRAL.caching,
      batch: MISTRAL.batch,
      benchmark: AA_LEADERBOARD,
    },
    checked: PRICES_CHECKED,
    notes: [
      "No Intelligence Index score is published, so it is priced but never recommended.",
      "Cached price derived from the 10% rule.",
      MISTRAL_DERIVED_NOTE,
    ],
  },

  // -------------------------------------------------------------- DeepSeek
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    apiId: "deepseek-v4-pro",
    role: "flagship",
    prices: { input: 1.32, output: 3.96 },
    cache: { read: 0.044, writeMultiplier: 1, automatic: true },
    batch: null,
    intelligenceIndex: 23,
    indexLabel: "DeepSeek V4 Pro 0813 Max",
    sources: { ...DEEPSEEK, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [DEEPSEEK_PEAK_NOTE, "DeepSeek has no batch API."],
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek V4.1 Flash",
    apiId: "deepseek-flash",
    role: "small",
    prices: { input: 0.3, output: 1.2 },
    cache: { read: 0.006, writeMultiplier: 1, automatic: true },
    batch: null,
    intelligenceIndex: 41,
    indexLabel: "DeepSeek V4.1 Flash 1214 Max",
    sources: { ...DEEPSEEK, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      DEEPSEEK_PEAK_NOTE,
      "DeepSeek lists two current API models, so it has no separate mid tier.",
    ],
  },

  // ------------------------------------------------- Groq (open-weight)
  {
    id: "groq-gpt-oss-120b",
    provider: "groq",
    name: "gpt-oss-120b (Groq)",
    apiId: "openai/gpt-oss-120b",
    role: "flagship",
    prices: { input: 0.33, output: 0.71 },
    cache: { read: 0.165, writeMultiplier: 1, automatic: true },
    batch: { input: 0.165, output: 0.355, cacheRead: null },
    intelligenceIndex: 4,
    indexLabel: "gpt-oss-120b High",
    sources: { ...GROQ, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Apache-2.0 open weights. Cached and batch prices derived from Groq's stated 50% discounts, which do not stack.",
    ],
  },
  {
    id: "groq-gpt-oss-20b",
    provider: "groq",
    name: "gpt-oss-20b (Groq)",
    apiId: "openai/gpt-oss-20b",
    role: "small",
    prices: { input: 0.17, output: 0.36 },
    cache: { read: 0.085, writeMultiplier: 1, automatic: true },
    batch: { input: 0.085, output: 0.18, cacheRead: null },
    intelligenceIndex: null,
    indexLabel: null,
    sources: { ...GROQ, benchmark: "https://artificialanalysis.ai/models/gpt-oss-20b" },
    checked: PRICES_CHECKED,
    notes: [
      "No Intelligence Index score is published, so it is priced but never recommended.",
      "Apache-2.0 open weights. Cached and batch prices derived from Groq's stated 50% discounts, which do not stack.",
    ],
  },

  // ---------------------------------------------- Together (open-weight)
  {
    id: "together-kimi-k3.1-pro",
    provider: "together",
    name: "Kimi K3.1 Pro (Together)",
    apiId: "moonshotai/Kimi-K3.1-Pro",
    role: "flagship",
    prices: { input: 2.0, output: 10.0 },
    cache: { read: 0.2, writeMultiplier: 1, automatic: true },
    batch: null,
    intelligenceIndex: 47,
    indexLabel: "Kimi K3.1 Pro",
    sources: { ...TOGETHER, caching: TOGETHER.pricing, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: [
      "Open weights under the Kimi K3.1 Pro License (custom, not OSI).",
      OPEN_WEIGHT_CACHE_NOTE,
      "Together's batch discount covers only two speech models, so chat models get none.",
    ],
  },
  {
    id: "together-glm-5.3-flash",
    provider: "together",
    name: "GLM-5.3 Flash (Together)",
    apiId: "zai-org/GLM-5.3-Flash",
    role: "mid",
    prices: { input: 0.15, output: 0.5 },
    cache: { read: 0.03, writeMultiplier: 1, automatic: true },
    batch: null,
    intelligenceIndex: 28,
    indexLabel: "GLM-5.3-Flash Max",
    sources: { ...TOGETHER, caching: TOGETHER.pricing, benchmark: AA_LEADERBOARD },
    checked: PRICES_CHECKED,
    notes: ["MIT-licensed open weights.", OPEN_WEIGHT_CACHE_NOTE],
  },
  {
    id: "together-qwen3.5-9b",
    provider: "together",
    name: "Qwen3.5 9B (Together)",
    apiId: "Qwen/Qwen3.5-9B",
    role: "small",
    prices: { input: 0.17, output: 0.25 },
    cache: null,
    batch: null,
    intelligenceIndex: null,
    indexLabel: null,
    sources: { ...TOGETHER, benchmark: "https://artificialanalysis.ai/models/qwen3-5-9b" },
    checked: PRICES_CHECKED,
    notes: [
      "Apache-2.0 open weights. No cached price is listed, so no caching saving is modelled.",
      "No Intelligence Index score is published, so it is priced but never recommended.",
    ],
  },
];

const byId = new Map(MODELS.map((m) => [m.id, m]));

export function getModel(id: string): Model {
  const model = byId.get(id);
  if (!model) throw new Error(`Unknown model id: ${id}`);
  return model;
}

export function findModel(id: string): Model | undefined {
  return byId.get(id);
}

export const MODEL_IDS = MODELS.map((m) => m.id) as [string, ...string[]];
