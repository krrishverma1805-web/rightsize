import { describe, expect, it, vi } from "vitest";
import { getModel } from "@/data/models";
import { parseIntakeOutput } from "@/lib/intake/schema";
import { runIntake, worstCaseCostUsd } from "@/lib/intake/run";
import type { IntakeConfig } from "@/lib/server/env";
import { MemoryStore } from "@/lib/server/store";
import { workloadSchema } from "@/lib/workload/schema";

const validOutput = {
  lines: [
    {
      label: "Support bot",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 160_000,
      inputTokens: 3_300,
      outputTokens: 300,
      taskType: "chat",
      quality: "good-enough",
      cachedPrefixPct: 90,
      batchablePct: 0,
      inferred: ["modelId", "requestsPerMonth", "inputTokens", "outputTokens", "quality"],
    },
    {
      label: "Nightly ticket tagging",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 6_000_000,
      inputTokens: 600,
      outputTokens: 20,
      taskType: "classification",
      quality: "cheapest",
      cachedPrefixPct: 0,
      batchablePct: 100,
      inferred: ["modelId", "inputTokens", "outputTokens"],
    },
  ],
  notes: "Assumed 4 calls per chat.",
};

describe("validating LLM output", () => {
  it("accepts output that matches the schema, with or without a code fence", () => {
    expect(parseIntakeOutput(JSON.stringify(validOutput)).ok).toBe(true);
    expect(parseIntakeOutput("```json\n" + JSON.stringify(validOutput) + "\n```").ok).toBe(true);
  });

  it("rejects a model id that is not in the priced catalogue", () => {
    const bad = structuredClone(validOutput);
    bad.lines[0].modelId = "gpt-4";
    const result = parseIntakeOutput(JSON.stringify(bad));
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.reason).toMatch(/^lines\.0\.modelId/);
  });

  it("rejects prose instead of JSON", () => {
    expect(parseIntakeOutput("Sure! Here is your workload: two lines…")).toEqual({ ok: false, reason: "not JSON" });
  });

  it("rejects impossible numbers and unknown enum values", () => {
    for (const patch of [
      { requestsPerMonth: 0 },
      { inputTokens: -10 },
      { outputTokens: 12.5 },
      { cachedPrefixPct: 140 },
      { taskType: "translation" },
      { inferred: ["price"] },
    ]) {
      const bad = structuredClone(validOutput);
      Object.assign(bad.lines[0], patch);
      expect(parseIntakeOutput(JSON.stringify(bad)).ok).toBe(false);
    }
  });

  it("rejects an empty line list", () => {
    expect(parseIntakeOutput(JSON.stringify({ lines: [], notes: "" })).ok).toBe(false);
  });
});

// ---------------------------------------------------------------- the route

const config: IntakeConfig = {
  model: getModel("deepseek-flash"),
  baseUrl: "https://llm.test/v1",
  apiKey: "test-key",
  dailyCapUsd: 4,
};

function completion(content: string, usage = { prompt_tokens: 2_000, completion_tokens: 600 }) {
  return new Response(JSON.stringify({ choices: [{ message: { content } }], usage }), { status: 200 });
}

const body = { description: "A support bot on GPT-4-class models, about 40k chats a month, long system prompt." };

describe("intake fallback paths", () => {
  it("reports 'disabled' with AI turned off and never calls the model", async () => {
    const fetchImpl = vi.fn();
    const result = await runIntake(body, { config: null, store: new MemoryStore(), fetchImpl, clientKey: "k" });
    expect(result).toMatchObject({ ok: false, code: "disabled", status: 503 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("treats schema-invalid model output exactly like a failed call", async () => {
    const store = new MemoryStore();
    const fetchImpl = vi.fn().mockResolvedValue(completion('{"lines":[{"modelId":"gpt-4"}],"notes":""}'));
    const result = await runIntake(body, { config, store, fetchImpl, clientKey: "k" });
    expect(result).toMatchObject({ ok: false, code: "invalid_output" });
    // Spend is settled to what the call actually cost.
    expect(store.spentToday()).toBeCloseTo((2_000 * 0.3 + 600 * 1.2) / 1e6, 10);
  });

  it("returns the validated lines on success", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(completion(JSON.stringify(validOutput)));
    const result = await runIntake(body, { config, store: new MemoryStore(), fetchImpl, clientKey: "k" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.output.lines).toHaveLength(2);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://llm.test/v1/chat/completions");
    expect(JSON.parse(init.body).response_format).toEqual({ type: "json_object" });
  });

  it("asks gpt-oss on Groq for short reasoning and caps completion tokens", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(completion(JSON.stringify(validOutput)));
    const groq = { ...config, model: getModel("groq-gpt-oss-120b") };
    await runIntake(body, { config: groq, store: new MemoryStore(), fetchImpl, clientKey: "k" });
    const sent = JSON.parse(fetchImpl.mock.calls[0][1].body);
    expect(sent).toMatchObject({ model: "openai/gpt-oss-120b", reasoning_effort: "low", max_completion_tokens: 1500 });
    expect(sent).not.toHaveProperty("max_tokens");
  });

  it("falls back on a timeout and keeps the full reservation", async () => {
    const store = new MemoryStore();
    const fetchImpl = vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    const result = await runIntake(body, { config, store, fetchImpl, clientKey: "k" });
    expect(result).toMatchObject({ ok: false, code: "timeout" });
    expect(store.spentToday()).toBeCloseTo(worstCaseCostUsd(config, body.description), 10);
  });

  it("refuses before calling the model once the daily cap would be exceeded", async () => {
    const store = new MemoryStore();
    const fetchImpl = vi.fn();
    const tinyCap = { ...config, dailyCapUsd: worstCaseCostUsd(config, body.description) / 2 };
    const result = await runIntake(body, { config: tinyCap, store, fetchImpl, clientKey: "k" });
    expect(result).toMatchObject({ ok: false, code: "cap_reached" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rate limits one visitor without affecting another", async () => {
    const store = new MemoryStore();
    const fetchImpl = vi.fn().mockImplementation(async () => completion(JSON.stringify(validOutput)));
    const run = (clientKey: string) => runIntake(body, { config, store, fetchImpl, clientKey });
    for (let i = 0; i < 3; i++) expect((await run("a")).ok).toBe(true);
    expect(await run("a")).toMatchObject({ ok: false, code: "rate_limited" });
    expect((await run("b")).ok).toBe(true);
  });

  it("rejects descriptions over the server-side length limit", async () => {
    const result = await runIntake(
      { description: "x".repeat(2_001) },
      { config, store: new MemoryStore(), fetchImpl: vi.fn(), clientKey: "k" },
    );
    expect(result).toMatchObject({ ok: false, code: "bad_request" });
  });
});

describe("public report data", () => {
  it("drops anything that isn't part of the workload, such as an email, before it is stored", () => {
    const parsed = workloadSchema.parse({
      email: "someone@example.com",
      company: "Acme",
      lines: [{ ...validOutput.lines[0], id: "a", inferred: undefined, email: "x@y.z" }],
      assumptions: { routingSharePct: 30, cacheHitRatePct: 80 },
    });
    expect(JSON.stringify(parsed)).not.toMatch(/@|Acme/);
  });
});
