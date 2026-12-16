import { MODELS, PRICES_CHECKED, getModel } from "@/data/models";
import { formatCents } from "@/lib/format";
import { cacheApplies, monthlyCost, toCents, type RunConfig } from "./pricing";
import { REQUIRED_TIER, TIER_LABELS, meetsRequirement, tierFor } from "./tiers";
import {
  LEVERS,
  type Assumptions,
  type Lever,
  type LineResult,
  type Model,
  type ModelOption,
  type ReportResult,
  type TaskType,
  type Workload,
  type WorkloadLine,
} from "./types";

/**
 * The lever pipeline.
 *
 *   0. today         current model, with whatever caching the provider does
 *                    automatically (no batch, no routing)
 *   1. downgrade     cheapest model that meets the line's quality bar
 *   2. caching       turn on prompt caching for the repeated prefix
 *   3. batch         move the deferrable share to the batch API
 *   4. routing       send a share of easy requests to a small model
 *   5. committed     Meterline's flat 20% off list price
 *
 * Each step starts from the configuration the previous step left behind, so
 * caching and batch are only ever priced on the model that will actually run
 * them, and routing only saves what is left after both. Every stage is
 * rounded to whole cents and savings are the differences between stages, so
 * the lever savings sum to (today − optimised) exactly.
 */

export const COMMITTED_DISCOUNT = 0.2;
export const EFFICIENT_BELOW_CENTS = 50_00;
export const METERLINE_FIT_FROM_CENTS = 1_000_00;

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  routingSharePct: 30,
  cacheHitRatePct: 80,
};

const TASK_NAMES: Record<TaskType, string> = {
  chat: "chat",
  classification: "classification and extraction",
  summarisation: "summarisation",
  code: "code generation",
  rag: "RAG and Q&A",
  agentic: "agentic, multi-step",
};

/**
 * Cheapest way to run a line on a model using caching and batch. Not every
 * combination helps: where a provider's batch discount doesn't stack with
 * caching, batching a prefix-heavy request can cost more than caching it, so
 * we try each and keep the cheapest. Automatic caching can't be switched off.
 */
function optimisedRunCost(line: WorkloadLine, model: Model, assumptions: Assumptions): number {
  const share = line.batchablePct / 100;
  const cachingChoices = model.cache?.automatic ? [true] : [false, true];
  const batchChoices = share > 0 ? [0, share] : [0];
  let best = Infinity;
  for (const caching of cachingChoices) {
    for (const batchShare of batchChoices) {
      best = Math.min(best, monthlyCost(line, { model, caching, batchShare }, assumptions));
    }
  }
  return best;
}

/** What runs without any change to the request: automatic caching only. */
function baseConfig(model: Model, batchShare = 0): RunConfig {
  return { model, caching: model.cache?.automatic ?? false, batchShare };
}

function cheapest(
  candidates: Model[],
  cost: (m: Model) => number,
): { model: Model; cost: number } | null {
  let best: { model: Model; cost: number } | null = null;
  for (const model of candidates) {
    const c = cost(model);
    const better =
      best === null ||
      c < best.cost - 1e-9 ||
      // Same price: prefer the higher-scoring model.
      (Math.abs(c - best.cost) <= 1e-9 &&
        (model.intelligenceIndex ?? -1) > (best.model.intelligenceIndex ?? -1));
    if (better) best = { model, cost: c };
  }
  return best;
}

function percentLess(from: number, to: number): number {
  return from <= 0 ? 0 : Math.round(((from - to) / from) * 100);
}

function tradeOffFor(
  option: Model,
  task: TaskType,
  cents: number,
  best: { model: Model; cents: number },
  current: Model,
): string {
  const tier = TIER_LABELS[tierFor(option, task)];
  const parts: string[] = [];
  if (option.id === best.model.id) {
    parts.push(`Cheapest option that meets your bar (${tier} tier).`);
  } else {
    parts.push(`${formatCents(cents - best.cents)}/mo more than the top pick.`);
    const extra = (option.intelligenceIndex ?? 0) - (best.model.intelligenceIndex ?? 0);
    parts.push(extra > 0 ? `Scores ${extra} points higher, so more headroom.` : `${tier} tier.`);
  }
  if (option.id === current.id) parts.push("No migration needed.");
  else if (option.provider === current.provider) parts.push("Same provider as today.");
  return parts.join(" ");
}

export function analyseLine(
  line: WorkloadLine,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
  catalogue: Model[] = MODELS,
): LineResult {
  const current = getModel(line.modelId);
  const batchShare = line.batchablePct / 100;
  const notes: string[] = [];
  const task = TASK_NAMES[line.taskType];

  // Stage 0: what they pay today.
  const today = monthlyCost(line, baseConfig(current), assumptions);

  // Stage 1: downgrade. Only to qualifying models, and only if cheaper.
  const qualifying = catalogue.filter((m) => meetsRequirement(m, line.taskType, line.quality));
  const pick = cheapest(qualifying, (m) => monthlyCost(line, baseConfig(m), assumptions));
  const recommended = pick && pick.cost < today - 1e-9 ? pick.model : current;
  const afterDowngrade = monthlyCost(line, baseConfig(recommended), assumptions);

  const currentQualifies = meetsRequirement(current, line.taskType, line.quality);
  if (!currentQualifies) {
    notes.push(
      `${current.name} sits below the tier you asked for on ${task} in our tier table; we priced it as-is and did not recommend an upgrade.`,
    );
  }

  // Stage 2: caching on the model that will actually run.
  let afterCaching = afterDowngrade;
  if (recommended.cache && !recommended.cache.automatic && cacheApplies(recommended, line)) {
    const withCache = monthlyCost(line, { model: recommended, caching: true, batchShare: 0 }, assumptions);
    // With a low hit rate the write premium can cost more than it saves.
    afterCaching = Math.min(afterDowngrade, withCache);
  }
  const cachingOn = afterCaching < afterDowngrade || (recommended.cache?.automatic ?? false);
  if (line.cachedPrefixPct > 0 && recommended.cache && !cacheApplies(recommended, line)) {
    notes.push(
      `The repeated prefix is shorter than ${recommended.name}'s minimum cacheable length, so no caching saving is counted.`,
    );
  }
  if (line.cachedPrefixPct > 0 && recommended.cache?.automatic && recommended.id === current.id) {
    notes.push(
      `${current.name} already caches repeated prefixes automatically, so that discount is part of today's cost, not a new saving.`,
    );
  }

  // Stage 3: batch on the deferrable share, only where it actually helps.
  let afterBatch = afterCaching;
  if (batchShare > 0 && recommended.batch) {
    const batched = Math.min(
      monthlyCost(line, { model: recommended, caching: cachingOn, batchShare }, assumptions),
      monthlyCost(line, { model: recommended, caching: recommended.cache?.automatic ?? false, batchShare }, assumptions),
    );
    if (batched < afterCaching) {
      afterBatch = batched;
    } else {
      notes.push(
        `${recommended.name}'s batch discount doesn't stack with caching, and for this prompt caching saves more, so nothing is batched.`,
      );
    }
  } else if (batchShare > 0) {
    notes.push(`${recommended.name} has no batch discount, so the deferrable share is priced normally.`);
  }

  // Stage 4: routing a share of easy requests to the cheapest basic-tier model.
  let afterRouting = afterBatch;
  let routingModel: Model | null = null;
  const routingShare = assumptions.routingSharePct / 100;
  if (line.quality === "frontier") {
    if (routingShare > 0) notes.push("No routing: you asked for every request to stay on a frontier model.");
  } else if (routingShare > 0) {
    const basic = catalogue.filter((m) => tierFor(m, line.taskType) >= 1);
    const target = cheapest(basic, (m) => optimisedRunCost(line, m, assumptions));
    if (target && target.model.id !== recommended.id && target.cost < afterBatch - 1e-9) {
      routingModel = target.model;
      afterRouting = (1 - routingShare) * afterBatch + routingShare * target.cost;
    }
  }

  // Every stage in whole cents; savings are neighbour differences.
  const s0 = toCents(today);
  const s1 = toCents(afterDowngrade);
  const s2 = toCents(afterCaching);
  const s3 = toCents(afterBatch);
  const s4 = toCents(afterRouting);
  const s5 = Math.round(s4 * (1 - COMMITTED_DISCOUNT));
  const stages: LineResult["stages"] = [s0, s1, s2, s3, s4, s5];

  const savings = Object.fromEntries(LEVERS.map((lever, i) => [lever, stages[i] - stages[i + 1]])) as Record<
    Lever,
    number
  >;

  // Top three qualifying options at their fully optimised (self-serve) cost.
  const ranked = qualifying
    .map((m) => ({ model: m, cents: toCents(optimisedRunCost(line, m, assumptions)) }))
    .sort((a, b) => a.cents - b.cents || (b.model.intelligenceIndex ?? 0) - (a.model.intelligenceIndex ?? 0))
    .slice(0, 3);
  const options: ModelOption[] = ranked.map(({ model, cents }) => ({
    modelId: model.id,
    tier: tierFor(model, line.taskType),
    monthlyCents: cents,
    tradeOff: tradeOffFor(model, line.taskType, cents, ranked[0], current),
  }));

  return {
    lineId: line.id,
    label: line.label,
    currentModelId: current.id,
    recommendedModelId: recommended.id,
    routingModelId: routingModel?.id ?? null,
    stages,
    savings,
    reason: reasonFor(line, current, recommended, s0, s1, currentQualifies),
    options,
    notes,
  };
}

function reasonFor(
  line: WorkloadLine,
  current: Model,
  recommended: Model,
  todayCents: number,
  downgradedCents: number,
  currentQualifies: boolean,
): string {
  const task = TASK_NAMES[line.taskType];
  const tier = TIER_LABELS[REQUIRED_TIER[line.quality]];
  if (recommended.id !== current.id) {
    return `${recommended.name} scores ${recommended.intelligenceIndex} on the Artificial Analysis Intelligence Index, which clears the ${tier} bar for ${task}, and costs ${percentLess(todayCents, downgradedCents)}% less than ${current.name} at this volume.`;
  }
  if (!currentQualifies) {
    return `Keep ${current.name}: nothing cheaper clears the ${tier} bar for ${task}, so the savings below come from pricing levers only.`;
  }
  return `${current.name} is already the cheapest model that clears the ${tier} bar for ${task}, so the savings below come from pricing levers.`;
}

export function analyseWorkload(workload: Workload, catalogue: Model[] = MODELS): ReportResult {
  const lines = workload.lines.map((line) => analyseLine(line, workload.assumptions, catalogue));
  const sumStage = (i: number) => lines.reduce((acc, l) => acc + l.stages[i], 0);
  const savings = Object.fromEntries(
    LEVERS.map((lever) => [lever, lines.reduce((acc, l) => acc + l.savings[lever], 0)]),
  ) as Record<Lever, number>;

  const currentCents = sumStage(0);
  const optimisedCents = sumStage(4);
  const withCommittedCents = sumStage(5);

  return {
    lines,
    currentCents,
    optimisedCents,
    withCommittedCents,
    savings,
    efficient: currentCents - optimisedCents < EFFICIENT_BELOW_CENTS,
    meterlineFit: currentCents - withCommittedCents >= METERLINE_FIT_FROM_CENTS,
    pricesChecked: PRICES_CHECKED,
  };
}
