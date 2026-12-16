import type { Assumptions, Model, WorkloadLine } from "./types";

/**
 * How a line is run on a given model. The optimiser builds one of these per
 * lever step; pricing just turns it into dollars.
 */
export interface RunConfig {
  model: Model;
  /** Use prompt caching for the repeated prefix, if the model supports it. */
  caching: boolean;
  /** 0–1: share of requests sent through the batch API, if the model has one. */
  batchShare: number;
}

interface EffectivePrices {
  input: number;
  output: number;
  cacheRead: number | null;
  batch: { input: number; output: number; cacheRead: number | null } | null;
}

/**
 * Prices that apply to a request of this size. Long-context rates apply to
 * the whole request once the input crosses the threshold (Anthropic and
 * OpenAI both bill it that way for the models we carry; for other OpenAI
 * models the docs are less explicit, and the whole-request reading is the
 * conservative one). Batch prices are scaled by the same ratio.
 */
export function effectivePrices(model: Model, inputTokens: number): EffectivePrices {
  const lc = model.longContext;
  const long = lc !== undefined && inputTokens > lc.thresholdTokens ? lc : null;

  const input = long ? long.input : model.prices.input;
  const output = long ? long.output : model.prices.output;
  const inScale = input / model.prices.input;
  const outScale = output / model.prices.output;

  let cacheRead: number | null = null;
  if (model.cache) {
    cacheRead = long ? (long.cacheRead ?? model.cache.read * inScale) : model.cache.read;
  }

  const batch = model.batch
    ? {
        input: model.batch.input * inScale,
        output: model.batch.output * outScale,
        cacheRead: model.batch.cacheRead === null ? null : model.batch.cacheRead * inScale,
      }
    : null;

  return { input, output, cacheRead, batch };
}

/** Whether caching can actually apply to this line on this model. */
export function cacheApplies(model: Model, line: WorkloadLine): boolean {
  if (!model.cache) return false;
  const prefix = line.inputTokens * (line.cachedPrefixPct / 100);
  if (prefix <= 0) return false;
  return model.cache.minPrefixTokens === undefined || prefix >= model.cache.minPrefixTokens;
}

/**
 * Input cost of the prefix per request, in token-dollars (divide by 1e6).
 * A hit pays the read price; a miss pays the write price (input × write
 * multiplier). The hit rate is an assumption the visitor can change.
 */
function prefixCost(
  prefixTokens: number,
  inputPrice: number,
  readPrice: number,
  writeMultiplier: number,
  hitRate: number,
): number {
  return prefixTokens * (hitRate * readPrice + (1 - hitRate) * inputPrice * writeMultiplier);
}

/** Monthly cost of a line under a run config, in dollars (unrounded). */
export function monthlyCost(line: WorkloadLine, config: RunConfig, assumptions: Assumptions): number {
  const { model } = config;
  const p = effectivePrices(model, line.inputTokens);
  const hitRate = assumptions.cacheHitRatePct / 100;
  const cacheOn = config.caching && cacheApplies(model, line);
  const prefix = line.inputTokens * (line.cachedPrefixPct / 100);
  const rest = line.inputTokens - prefix;
  const writeMultiplier = model.cache?.writeMultiplier ?? 1;

  const standardPerRequest =
    (cacheOn && p.cacheRead !== null
      ? rest * p.input + prefixCost(prefix, p.input, p.cacheRead, writeMultiplier, hitRate)
      : line.inputTokens * p.input) +
    line.outputTokens * p.output;

  const batchShare = p.batch ? Math.min(Math.max(config.batchShare, 0), 1) : 0;
  let batchPerRequest = 0;
  if (p.batch && batchShare > 0) {
    // When a provider says batch and cache discounts don't stack, the whole
    // prompt is billed at the batch input rate.
    const batchInput =
      cacheOn && p.batch.cacheRead !== null
        ? rest * p.batch.input +
          prefixCost(prefix, p.batch.input, p.batch.cacheRead, writeMultiplier, hitRate)
        : line.inputTokens * p.batch.input;
    batchPerRequest = batchInput + line.outputTokens * p.batch.output;
  }

  const perRequest = (1 - batchShare) * standardPerRequest + batchShare * batchPerRequest;
  return (line.requestsPerMonth * perRequest) / 1_000_000;
}

export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}
