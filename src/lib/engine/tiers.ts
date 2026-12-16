import type { Model, QualityRequirement, TaskType, Tier } from "./types";

/**
 * Quality tiers per task type.
 *
 * The single public score we could source for every current model is the
 * Artificial Analysis Intelligence Index (v5.0.2). It leans on agentic and
 * coding evaluations, so the same score clears a higher bar on easy tasks
 * than on hard ones. We encode that with per-task thresholds instead of
 * pretending we have a separate benchmark for each task.
 *
 * The thresholds are a judgment call and are written up in MODEL_TIERS.md.
 */

export type TaskDifficulty = "hard" | "medium" | "easy";

export const TASK_DIFFICULTY: Record<TaskType, TaskDifficulty> = {
  code: "hard",
  agentic: "hard",
  chat: "medium",
  rag: "medium",
  classification: "easy",
  summarisation: "easy",
};

/** Frontier is the same bar for every task: the current top group. */
export const FRONTIER_MIN_INDEX = 55;

/** Minimum index for tier 2 ("strong") and tier 1 ("basic") by difficulty. */
export const TIER_THRESHOLDS: Record<TaskDifficulty, { strong: number; basic: number }> = {
  hard: { strong: 45, basic: 30 },
  medium: { strong: 35, basic: 20 },
  easy: { strong: 25, basic: 10 },
};

export const TIER_LABELS: Record<Tier, string> = {
  3: "Frontier",
  2: "Strong",
  1: "Basic",
  0: "Not rated",
};

export const REQUIRED_TIER: Record<QualityRequirement, Tier> = {
  frontier: 3,
  "good-enough": 2,
  cheapest: 1,
};

export function tierFor(model: Pick<Model, "intelligenceIndex">, task: TaskType): Tier {
  const score = model.intelligenceIndex;
  if (score === null) return 0;
  if (score >= FRONTIER_MIN_INDEX) return 3;
  const { strong, basic } = TIER_THRESHOLDS[TASK_DIFFICULTY[task]];
  if (score >= strong) return 2;
  if (score >= basic) return 1;
  return 0;
}

export function meetsRequirement(
  model: Pick<Model, "intelligenceIndex">,
  task: TaskType,
  requirement: QualityRequirement,
): boolean {
  return tierFor(model, task) >= REQUIRED_TIER[requirement];
}
