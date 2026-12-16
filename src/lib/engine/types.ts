/**
 * Shared types for the cost engine. Everything here is plain data so the same
 * objects can be computed in the browser, recomputed on the server, stored as
 * JSON and rendered on the public report page.
 */

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "together",
] as const;
export type ProviderId = (typeof PROVIDERS)[number];

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = ["frontier", "good-enough", "cheapest"] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

/** 3 = frontier, 2 = strong, 1 = basic, 0 = below basic or unscored. */
export type Tier = 0 | 1 | 2 | 3;

/** USD per 1M tokens. */
export interface TokenPrices {
  input: number;
  output: number;
}

export interface CachePricing {
  /** Price of a cached (hit) input token, USD per 1M. */
  read: number;
  /**
   * Price of writing the prefix into the cache, as a multiple of the input
   * price. 1 means "a miss costs the normal input price"; Anthropic's 5-minute
   * cache is 1.25.
   */
  writeMultiplier: number;
  /**
   * True when the provider caches repeated prefixes without any change to the
   * request. A team on such a model already gets the discount today, so the
   * engine counts it in the current cost and never claims it as a new saving.
   */
  automatic: boolean;
  /** Prefixes shorter than this are never cached. */
  minPrefixTokens?: number;
}

export interface BatchPricing extends TokenPrices {
  /**
   * Cache-read price inside a batch job, or null when the provider says batch
   * and caching discounts do not stack (prefix is billed at batch input).
   */
  cacheRead: number | null;
}

export interface LongContextPricing extends TokenPrices {
  /** Requests whose input exceeds this many tokens are billed at these rates. */
  thresholdTokens: number;
  cacheRead?: number;
}

export interface Model {
  id: string;
  provider: ProviderId;
  name: string;
  /** Model string sent to the provider's API. */
  apiId: string;
  /** How the provider positions it in its own line-up. */
  role: "flagship" | "mid" | "small";
  prices: TokenPrices;
  cache: CachePricing | null;
  batch: BatchPricing | null;
  longContext?: LongContextPricing;
  /**
   * Artificial Analysis Intelligence Index, or null when no score is
   * published. Unscored models can be priced but are never recommended.
   */
  intelligenceIndex: number | null;
  /** Row label the score was read from (e.g. "GPT-6.3 Astra Max"). */
  indexLabel: string | null;
  sources: {
    pricing: string;
    caching?: string;
    batch?: string;
    benchmark: string;
  };
  /** YYYY-MM-DD the prices and score were read. */
  checked: string;
  /** Caveats shown next to the model on the results page and in the docs. */
  notes?: string[];
}

export interface WorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  inputTokens: number;
  outputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  /** 0–100: share of each request's input that is a repeated prefix. */
  cachedPrefixPct: number;
  /** 0–100: share of requests that can wait up to 24 hours. */
  batchablePct: number;
}

export interface Assumptions {
  /** 0–100: share of requests easy enough to send to a small model. */
  routingSharePct: number;
  /** 0–100: share of prefix reads that hit a warm cache. */
  cacheHitRatePct: number;
}

export interface Workload {
  lines: WorkloadLine[];
  assumptions: Assumptions;
}

export const LEVERS = ["downgrade", "caching", "batch", "routing", "committed"] as const;
export type Lever = (typeof LEVERS)[number];

export interface ModelOption {
  modelId: string;
  tier: Tier;
  /** Monthly cost on this model with caching and batch applied, cents. */
  monthlyCents: number;
  tradeOff: string;
}

export interface LineResult {
  lineId: string;
  label: string;
  currentModelId: string;
  recommendedModelId: string;
  routingModelId: string | null;
  /**
   * Cost after each step, integer cents. stages[0] is today's cost and each
   * following entry applies one more lever, in LEVERS order. Savings are the
   * differences between neighbours, so they always sum to the total exactly.
   */
  stages: [number, number, number, number, number, number];
  savings: Record<Lever, number>;
  reason: string;
  /** Up to three cheapest qualifying options, cheapest first. */
  options: ModelOption[];
  notes: string[];
}

export interface ReportResult {
  lines: LineResult[];
  /** Today's monthly spend, cents. */
  currentCents: number;
  /** After the four levers the customer controls, cents. */
  optimisedCents: number;
  /** After Meterline's committed-capacity discount as well, cents. */
  withCommittedCents: number;
  savings: Record<Lever, number>;
  /** Self-serve savings under $50/month: we say so instead of inflating them. */
  efficient: boolean;
  /** Total savings, Meterline's discount included, of $1,000/month or more. */
  meterlineFit: boolean;
  pricesChecked: string;
}
