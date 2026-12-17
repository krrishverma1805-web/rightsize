import type { IntakeConfig } from "@/lib/server/env";
import { withinLimits } from "@/lib/server/request";
import type { Store } from "@/lib/server/store";
import { systemPrompt, userPrompt } from "./prompt";
import { intakeRequestSchema, parseIntakeOutput, type IntakeErrorCode, type IntakeResponse } from "./schema";

/**
 * The plain-English intake, end to end: validate input, rate limit, reserve
 * budget, call the model, validate its JSON, settle the real cost.
 *
 * Dependencies are passed in so tests can run every failure path without a
 * network or a database.
 */

export const MAX_OUTPUT_TOKENS = 1_500;
export const TIMEOUT_MS = 15_000;
/** Pessimistic: real tokenizers average closer to 4 characters per token. */
const CHARS_PER_TOKEN_UPPER_BOUND = 3;
const MESSAGE_OVERHEAD_TOKENS = 50;

export interface IntakeDeps {
  config: IntakeConfig | null;
  store: Store | null;
  fetchImpl: typeof fetch;
  /** Hashed visitor key for rate limiting. */
  clientKey: string;
}

type Result = IntakeResponse & { status: number };

const fail = (status: number, code: IntakeErrorCode, message: string): Result => ({ ok: false, code, message, status });

const FALLBACK = "Your description is kept; you can fill in the form below instead.";

/** Most a single call can cost, from the catalogue price of the intake model. */
export function worstCaseCostUsd(config: IntakeConfig, description: string): number {
  const promptChars = systemPrompt().length + userPrompt(description).length;
  const inputTokens = Math.ceil(promptChars / CHARS_PER_TOKEN_UPPER_BOUND) + MESSAGE_OVERHEAD_TOKENS;
  const { input, output } = config.model.prices;
  return (inputTokens * input + MAX_OUTPUT_TOKENS * output) / 1_000_000;
}

export async function runIntake(body: unknown, deps: IntakeDeps): Promise<Result> {
  const { config, store } = deps;
  if (!config || !store) {
    return fail(503, "disabled", "The AI intake is switched off right now. The form below works the same without it.");
  }

  const request = intakeRequestSchema.safeParse(body);
  if (!request.success) return fail(400, "bad_request", request.error.issues[0].message);
  const { description } = request.data;

  if (!(await withinLimits(store, "intake", deps.clientKey))) {
    return fail(429, "rate_limited", `You've used the AI intake a lot in a short time. Try again in a minute. ${FALLBACK}`);
  }

  // Reserve the worst case *before* calling, so concurrent requests can never
  // push the day past the cap. Settled to the real cost afterwards.
  const reserved = worstCaseCostUsd(config, description);
  if (!(await store.reserveSpend(reserved, config.dailyCapUsd))) {
    return fail(
      503,
      "cap_reached",
      `Today's budget for the AI intake is used up (we cap it at $${config.dailyCapUsd} a day to keep the tool free). It resets at 00:00 UTC. ${FALLBACK}`,
    );
  }

  let actual = reserved;
  try {
    const response = await deps.fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify(requestBody(config, description)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      // The provider's error text says why (bad key, unknown model, bad
      // parameter). It never echoes the key or the user's description.
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      console.error("intake upstream error", response.status, detail);
      return fail(502, "upstream_error", `The parser is unavailable right now. ${FALLBACK}`);
    }

    const completion = (await response.json()) as ChatCompletion;
    const usage = completion.usage;
    if (usage && Number.isFinite(usage.prompt_tokens) && Number.isFinite(usage.completion_tokens)) {
      const { input, output } = config.model.prices;
      actual = (usage.prompt_tokens * input + usage.completion_tokens * output) / 1_000_000;
    }

    const content = completion.choices?.[0]?.message?.content ?? "";
    const parsed = parseIntakeOutput(content);
    if (!parsed.ok) {
      console.warn("intake output failed validation:", parsed.reason);
      return fail(
        422,
        "invalid_output",
        `We couldn't turn that into a valid workload. Mentioning the model, the monthly volume and what the task is usually helps. ${FALLBACK}`,
      );
    }
    return { ok: true, output: parsed.value, status: 200 };
  } catch (error) {
    if (error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError")) {
      return fail(504, "timeout", `The parser took too long to answer. ${FALLBACK}`);
    }
    console.error("intake call failed", error);
    return fail(502, "upstream_error", `The parser is unavailable right now. ${FALLBACK}`);
  } finally {
    // If usage never came back (timeout, network error) we keep the full
    // reservation: the provider may still have billed the call.
    await store.settleSpend(reserved, actual).catch((e) => console.error("settleSpend failed", e));
  }
}

interface ChatCompletion {
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
}

function requestBody(config: IntakeConfig, description: string) {
  // OpenAI and Groq document max_completion_tokens; the other
  // OpenAI-compatible endpoints we support take max_tokens.
  const usesCompletionTokens = config.model.provider === "openai" || config.model.provider === "groq";
  const limit = usesCompletionTokens ? { max_completion_tokens: MAX_OUTPUT_TOKENS } : { max_tokens: MAX_OUTPUT_TOKENS };
  // Groq's models in the catalogue are gpt-oss, which reasons before it
  // answers, and the reasoning counts toward the token limit. Filling in a
  // form needs little of it, so keep it short and leave room for the JSON.
  const reasoning = config.model.provider === "groq" ? { reasoning_effort: "low" } : {};
  return {
    model: config.model.apiId,
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt(description) },
    ],
    response_format: { type: "json_object" },
    temperature: 0,
    ...limit,
    ...reasoning,
  };
}
