import { DEFAULT_ASSUMPTIONS } from "@/lib/engine/optimize";
import type { Assumptions, QualityRequirement, TaskType, Workload, WorkloadLine } from "@/lib/engine/types";
import { workloadLineSchema } from "./schema";

/**
 * The form edits a *draft*: numbers are kept as the strings the visitor typed
 * so a half-typed value ("1e", "") doesn't get coerced away. A draft becomes a
 * Workload only once every line validates.
 */

export const NUMERIC_FIELDS = [
  "requestsPerMonth",
  "inputTokens",
  "outputTokens",
  "cachedPrefixPct",
  "batchablePct",
] as const;
export type NumericField = (typeof NUMERIC_FIELDS)[number];
export type DraftField = NumericField | "modelId" | "taskType" | "quality" | "label";

export interface DraftLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: string;
  inputTokens: string;
  outputTokens: string;
  taskType: TaskType;
  quality: QualityRequirement;
  cachedPrefixPct: string;
  batchablePct: string;
  /** Fields the AI intake filled in and the visitor hasn't touched since. */
  inferred: DraftField[];
}

export interface Draft {
  lines: DraftLine[];
  assumptions: Assumptions;
  description: string;
}

export const FIELD_LABELS: Record<DraftField, string> = {
  label: "Name",
  modelId: "Model",
  requestsPerMonth: "Requests per month",
  inputTokens: "Avg input tokens",
  outputTokens: "Avg output tokens",
  taskType: "Task type",
  quality: "Quality requirement",
  cachedPrefixPct: "Repeated prefix",
  batchablePct: "Can wait 24h",
};

export function newLineId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function blankLine(): DraftLine {
  return {
    id: newLineId(),
    label: "",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: "",
    inputTokens: "",
    outputTokens: "",
    taskType: "chat",
    quality: "good-enough",
    cachedPrefixPct: "0",
    batchablePct: "0",
    inferred: [],
  };
}

export function emptyDraft(): Draft {
  return { lines: [blankLine()], assumptions: { ...DEFAULT_ASSUMPTIONS }, description: "" };
}

/** A filled-in example so a cold visitor can see a report in one click. */
export function exampleDraft(): Draft {
  return {
    description: "",
    assumptions: { ...DEFAULT_ASSUMPTIONS },
    lines: [
      {
        id: newLineId(),
        label: "Support chat",
        modelId: "claude-opus-5-5",
        requestsPerMonth: "120000",
        inputTokens: "3500",
        outputTokens: "400",
        taskType: "chat",
        quality: "good-enough",
        cachedPrefixPct: "70",
        batchablePct: "0",
        inferred: [],
      },
      {
        id: newLineId(),
        label: "Nightly ticket tagging",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: "200000",
        inputTokens: "900",
        outputTokens: "40",
        taskType: "classification",
        quality: "cheapest",
        cachedPrefixPct: "50",
        batchablePct: "100",
        inferred: [],
      },
    ],
  };
}

function parseNumber(raw: string): number | undefined {
  const trimmed = raw.trim().replace(/,/g, "");
  if (trimmed === "") return undefined;
  const n = Number(trimmed);
  return Number.isNaN(n) ? Number.NaN : n;
}

export type LineErrors = Partial<Record<DraftField, string>>;

/** Validate one draft line; returns either the typed line or per-field errors. */
export function parseLine(draft: DraftLine): { line: WorkloadLine; errors: null } | { line: null; errors: LineErrors } {
  const errors: LineErrors = {};
  const numbers: Partial<Record<NumericField, number>> = {};
  for (const field of NUMERIC_FIELDS) {
    const value = parseNumber(draft[field]);
    if (value === undefined) errors[field] = `${FIELD_LABELS[field]} is required`;
    else if (Number.isNaN(value)) errors[field] = `${FIELD_LABELS[field]} must be a number`;
    else numbers[field] = value;
  }

  const candidate = {
    id: draft.id,
    label: draft.label,
    modelId: draft.modelId,
    taskType: draft.taskType,
    quality: draft.quality,
    ...numbers,
  };
  const parsed = workloadLineSchema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as DraftField;
      // Missing/NaN numbers already have a clearer message from above.
      if (!errors[field]) errors[field] = issue.message;
    }
  }
  if (Object.keys(errors).length > 0 || !parsed.success) return { line: null, errors };
  return { line: parsed.data as WorkloadLine, errors: null };
}

export function draftToWorkload(draft: Draft): Workload | null {
  const lines: WorkloadLine[] = [];
  for (const d of draft.lines) {
    const { line } = parseLine(d);
    if (!line) return null;
    lines.push({ ...line, label: line.label || `Line ${lines.length + 1}` });
  }
  return lines.length > 0 ? { lines, assumptions: draft.assumptions } : null;
}

/** Turn a stored workload back into an editable draft. */
export function workloadToDraft(workload: Workload): Draft {
  return {
    description: "",
    assumptions: workload.assumptions,
    lines: workload.lines.map((l) => ({
      id: l.id,
      label: l.label,
      modelId: l.modelId,
      requestsPerMonth: String(l.requestsPerMonth),
      inputTokens: String(l.inputTokens),
      outputTokens: String(l.outputTokens),
      taskType: l.taskType,
      quality: l.quality,
      cachedPrefixPct: String(l.cachedPrefixPct),
      batchablePct: String(l.batchablePct),
      inferred: [],
    })),
  };
}

const STORAGE_KEY = "rightsize:draft:v1";

export function loadDraft(storage: Pick<Storage, "getItem"> | undefined): Draft | null {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Draft;
    if (!Array.isArray(value.lines) || value.lines.length === 0) return null;
    return {
      description: typeof value.description === "string" ? value.description : "",
      assumptions: { ...DEFAULT_ASSUMPTIONS, ...value.assumptions },
      lines: value.lines.map((l) => ({ ...blankLine(), ...l, inferred: Array.isArray(l.inferred) ? l.inferred : [] })),
    };
  } catch {
    // Corrupt or foreign data: start fresh rather than crash the form.
    return null;
  }
}

export function saveDraft(storage: Pick<Storage, "setItem"> | undefined, draft: Draft): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Private mode or full storage: the form still works, it just won't persist.
  }
}
