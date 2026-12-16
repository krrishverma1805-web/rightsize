import { describe, expect, it } from "vitest";
import { MODELS, getModel } from "@/data/models";
import { DEFAULT_ASSUMPTIONS, analyseLine, analyseWorkload } from "@/lib/engine/optimize";
import { monthlyCost } from "@/lib/engine/pricing";
import { meetsRequirement, tierFor } from "@/lib/engine/tiers";
import {
  LEVERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type Model,
  type WorkloadLine,
} from "@/lib/engine/types";

function line(overrides: Partial<WorkloadLine>): WorkloadLine {
  return {
    id: "l1",
    label: "test",
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 100_000,
    inputTokens: 2_000,
    outputTokens: 500,
    taskType: "chat",
    quality: "frontier",
    cachedPrefixPct: 0,
    batchablePct: 0,
    ...overrides,
  };
}

const noLevers = { model: getModel("claude-sonnet-5-5"), caching: false, batchShare: 0 };

describe("current monthly cost", () => {
  it("matches a hand calculation for one line", () => {
    // 100k × (2,000 × $2 + 500 × $10) / 1M = $900.00
    expect(monthlyCost(line({}), noLevers, DEFAULT_ASSUMPTIONS)).toBeCloseTo(900, 6);
    expect(analyseLine(line({})).stages[0]).toBe(90_000);
  });

  it("sums two independent lines", () => {
    // Line 2: 200k × (800 × $8 + 50 × $40) / 1M = $1,680.00
    const result = analyseWorkload({
      lines: [
        line({}),
        line({
          id: "l2",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 200_000,
          inputTokens: 800,
          outputTokens: 50,
          taskType: "classification",
          quality: "cheapest",
        }),
      ],
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    expect(result.currentCents).toBe(258_000);
  });

  it("switches to long-context rates above the threshold", () => {
    // Haiku 5.5 over 100K tokens: 100 × (150,000 × $0.50 + 1,000 × $2.50) / 1M = $7.75
    const l = line({ modelId: "claude-haiku-5-5", requestsPerMonth: 100, inputTokens: 150_000, outputTokens: 1_000 });
    const cost = monthlyCost(l, { model: getModel("claude-haiku-5-5"), caching: false, batchShare: 0 }, DEFAULT_ASSUMPTIONS);
    expect(cost).toBeCloseTo(7.75, 6);
  });
});

describe("pricing levers", () => {
  it("charges the cache write premium on misses, not a flat discount", () => {
    // Haiku 5.5, 4,000 input of which 2,000 is prefix, 80% hit rate:
    // 2,000 × $0.10 + 2,000 × (0.8 × $0.01 + 0.2 × $0.10 × 1.25) + 500 × $0.50 = 516 per request
    const l = line({ modelId: "claude-haiku-5-5", requestsPerMonth: 10_000, inputTokens: 4_000, cachedPrefixPct: 50 });
    const cost = monthlyCost(l, { model: getModel("claude-haiku-5-5"), caching: true, batchShare: 0 }, DEFAULT_ASSUMPTIONS);
    expect(cost).toBeCloseTo(5.16, 6);
  });

  it("does not stack batch and cache discounts where the provider says they don't", () => {
    // Groq gpt-oss-120b, all batched: whole prompt at batch input $0.165, output $0.355.
    const l = line({
      modelId: "groq-gpt-oss-120b",
      requestsPerMonth: 10_000,
      inputTokens: 1_000,
      outputTokens: 100,
      cachedPrefixPct: 50,
      batchablePct: 100,
    });
    const cost = monthlyCost(l, { model: getModel("groq-gpt-oss-120b"), caching: true, batchShare: 1 }, DEFAULT_ASSUMPTIONS);
    expect(cost).toBeCloseTo(2.005, 6);
  });

  it("never claims automatic caching as a new saving", () => {
    const l = line({ modelId: "gpt-6.2-sol", cachedPrefixPct: 80, quality: "frontier" });
    const result = analyseLine(l);
    expect(result.recommendedModelId).toBe("gpt-6.2-sol");
    expect(result.savings.caching).toBe(0);
  });
});

describe("recommendations", () => {
  it("moves a classification job off a frontier model to the cheapest qualifying one", () => {
    const result = analyseLine(
      line({
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 200_000,
        inputTokens: 800,
        outputTokens: 50,
        taskType: "classification",
        quality: "cheapest",
      }),
    );
    // GPT-6 Luna and Claude Haiku 5.5 tie on price; the higher-scoring one wins.
    expect(result.recommendedModelId).toBe("claude-haiku-5-5");
    expect(result.stages[1]).toBe(2_100);
    expect(result.savings.downgrade).toBe(168_000 - 2_100);
  });

  it("keeps a model that is already the cheapest at the required tier", () => {
    const result = analyseLine(line({}));
    expect(result.recommendedModelId).toBe("claude-sonnet-5-5");
    expect(result.savings.downgrade).toBe(0);
  });

  it("never recommends a model without a published score", () => {
    const unscored: Model = { ...getModel("gpt-6-luna"), id: "free-unscored", intelligenceIndex: null, prices: { input: 0.001, output: 0.001 } };
    const result = analyseLine(line({ taskType: "summarisation", quality: "cheapest" }), DEFAULT_ASSUMPTIONS, [...MODELS, unscored]);
    expect(result.recommendedModelId).not.toBe("free-unscored");
    expect(result.routingModelId).not.toBe("free-unscored");
  });

  it("does not route away from a frontier requirement", () => {
    const result = analyseLine(line({ quality: "frontier" }), { routingSharePct: 50, cacheHitRatePct: 80 });
    expect(result.routingModelId).toBeNull();
    expect(result.savings.routing).toBe(0);
  });

  it("says so honestly when there is little to save", () => {
    const result = analyseWorkload({
      lines: [line({ modelId: "gpt-6-luna", requestsPerMonth: 1_000, inputTokens: 100, outputTokens: 100, quality: "cheapest" })],
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    expect(result.efficient).toBe(true);
    expect(result.meterlineFit).toBe(false);
  });
});

describe("no double counting", () => {
  // Small deterministic PRNG so failures are reproducible.
  function rng(seed: number) {
    return () => {
      seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
      return seed / 4_294_967_296;
    };
  }

  it("lever savings sum to today minus optimised, to the cent, for 500 random workloads", () => {
    const rand = rng(42);
    const pickFrom = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

    for (let i = 0; i < 500; i++) {
      const lines = Array.from({ length: 1 + Math.floor(rand() * 4) }, (_, j) =>
        line({
          id: `l${j}`,
          modelId: pickFrom(MODELS).id,
          requestsPerMonth: 1 + Math.floor(rand() * 5_000_000),
          inputTokens: 1 + Math.floor(rand() * 300_000),
          outputTokens: 1 + Math.floor(rand() * 4_000),
          taskType: pickFrom(TASK_TYPES),
          quality: pickFrom(QUALITY_REQUIREMENTS),
          cachedPrefixPct: Math.floor(rand() * 101),
          batchablePct: Math.floor(rand() * 101),
        }),
      );
      const result = analyseWorkload({
        lines,
        assumptions: { routingSharePct: Math.floor(rand() * 101), cacheHitRatePct: Math.floor(rand() * 101) },
      });

      for (const l of result.lines) {
        const total = LEVERS.reduce((acc, lever) => acc + l.savings[lever], 0);
        expect(total).toBe(l.stages[0] - l.stages[5]);
        for (const lever of LEVERS) expect(l.savings[lever]).toBeGreaterThanOrEqual(0);
        // A downgrade target must meet the line's own bar.
        const input = lines.find((x) => x.id === l.lineId)!;
        if (l.recommendedModelId !== l.currentModelId) {
          expect(meetsRequirement(getModel(l.recommendedModelId), input.taskType, input.quality)).toBe(true);
        }
        if (l.routingModelId) expect(tierFor(getModel(l.routingModelId), input.taskType)).toBeGreaterThanOrEqual(1);
      }

      const selfServe = result.savings.downgrade + result.savings.caching + result.savings.batch + result.savings.routing;
      expect(selfServe).toBe(result.currentCents - result.optimisedCents);
      expect(selfServe + result.savings.committed).toBe(result.currentCents - result.withCommittedCents);
    }
  });
});
