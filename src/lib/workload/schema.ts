import { z } from "zod";
import { MODEL_IDS } from "@/data/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/engine/types";

/**
 * Input limits. The same schema runs in the browser (to show field errors)
 * and on the server (so nothing bigger than this reaches the engine or the
 * database, whatever the client sends).
 */
export const LIMITS = {
  lines: 10,
  label: 60,
  requestsPerMonth: 10_000_000_000,
  inputTokens: 2_000_000,
  outputTokens: 500_000,
  description: 2_000,
} as const;

const positiveWhole = (field: string, max: number) =>
  z
    .number({ error: `${field} must be a number` })
    .refine(Number.isFinite, `${field} must be a number`)
    .int(`${field} must be a whole number`)
    .min(1, `${field} must be at least 1`)
    .max(max, `${field} can be at most ${max.toLocaleString("en-US")}`);

const percent = (field: string) =>
  z
    .number({ error: `${field} must be a number` })
    .refine(Number.isFinite, `${field} must be a number`)
    .min(0, `${field} can't be below 0%`)
    .max(100, `${field} can't be above 100%`);

export const workloadLineSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().max(LIMITS.label),
  modelId: z.enum(MODEL_IDS, { error: "Pick a model from the list" }),
  requestsPerMonth: positiveWhole("Requests per month", LIMITS.requestsPerMonth),
  inputTokens: positiveWhole("Input tokens", LIMITS.inputTokens),
  outputTokens: positiveWhole("Output tokens", LIMITS.outputTokens),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  cachedPrefixPct: percent("Repeated prefix"),
  batchablePct: percent("Deferrable share"),
});

export const assumptionsSchema = z.object({
  routingSharePct: percent("Routing share"),
  cacheHitRatePct: percent("Cache hit rate"),
});

export const workloadSchema = z.object({
  lines: z.array(workloadLineSchema).min(1, "Add at least one line").max(LIMITS.lines),
  assumptions: assumptionsSchema,
});

export type WorkloadInput = z.infer<typeof workloadSchema>;
