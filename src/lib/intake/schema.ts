import { z } from "zod";
import { MODEL_IDS } from "@/data/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/engine/types";
import { LIMITS } from "@/lib/workload/schema";

/**
 * What the intake model must return. This is validated in code before
 * anything reads it; output that fails is treated exactly like a failed call.
 *
 * `inferred` lists the fields the model had to guess rather than read from
 * the description. The form marks those so the visitor reviews them.
 */

export const INFERABLE_FIELDS = [
  "label",
  "modelId",
  "requestsPerMonth",
  "inputTokens",
  "outputTokens",
  "taskType",
  "quality",
  "cachedPrefixPct",
  "batchablePct",
] as const;

const whole = (max: number) => z.number().int().min(1).max(max);
const pct = z.number().min(0).max(100);

export const intakeLineSchema = z.object({
  label: z.string().trim().min(1).max(LIMITS.label),
  modelId: z.enum(MODEL_IDS),
  requestsPerMonth: whole(LIMITS.requestsPerMonth),
  inputTokens: whole(LIMITS.inputTokens),
  outputTokens: whole(LIMITS.outputTokens),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  cachedPrefixPct: pct,
  batchablePct: pct,
  inferred: z.array(z.enum(INFERABLE_FIELDS)).max(INFERABLE_FIELDS.length),
});

export const intakeOutputSchema = z.object({
  lines: z.array(intakeLineSchema).min(1).max(LIMITS.lines),
  notes: z.string().max(500),
});

export type IntakeLine = z.infer<typeof intakeLineSchema>;
export type IntakeOutput = z.infer<typeof intakeOutputSchema>;

export const intakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Tell us a little more: at least a sentence about the workload.")
    .max(LIMITS.description, `Keep it under ${LIMITS.description} characters.`),
});

export type IntakeErrorCode =
  | "disabled"
  | "bad_request"
  | "rate_limited"
  | "cap_reached"
  | "timeout"
  | "upstream_error"
  | "invalid_output";

export type IntakeResponse =
  | { ok: true; output: IntakeOutput }
  | { ok: false; code: IntakeErrorCode; message: string };

/**
 * Parse the model's raw text. Accepts a bare JSON object, or one wrapped in a
 * ```json fence (some models add one even in JSON mode). Anything else fails.
 */
export function parseIntakeOutput(raw: string): { ok: true; value: IntakeOutput } | { ok: false; reason: string } {
  const fenced = raw.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  const text = fenced ? fenced[1] : raw.trim();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not JSON" };
  }
  const parsed = intakeOutputSchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, reason: `${first.path.join(".") || "root"}: ${first.message}` };
  }
  return { ok: true, value: parsed.data };
}
