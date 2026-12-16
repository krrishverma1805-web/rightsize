"use client";

import { MODELS, PROVIDER_NAMES } from "@/data/models";
import { Field, inputClass } from "@/components/ui/Field";
import { PROVIDERS, QUALITY_REQUIREMENTS, TASK_TYPES, type QualityRequirement, type TaskType } from "@/lib/engine/types";
import { FIELD_LABELS, type DraftField, type DraftLine, type LineErrors, type NumericField } from "@/lib/workload/draft";

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification / extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG / Q&A",
  agentic: "Agentic / multi-step",
};

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  "good-enough": "Good enough is fine",
  cheapest: "Cheapest that works",
};

const NUMBER_HINTS: Record<NumericField, string> = {
  requestsPerMonth: "API calls, not conversations",
  inputTokens: "Prompt + context per call",
  outputTokens: "Response length per call",
  cachedPrefixPct: "System prompt or shared context, % of input",
  batchablePct: "% of calls that can wait up to 24h",
};

interface LineEditorProps {
  line: DraftLine;
  index: number;
  errors: LineErrors;
  showErrors: boolean;
  canRemove: boolean;
  onChange: (field: DraftField, value: string) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

export function LineEditor({ line, index, errors, showErrors, canRemove, onChange, onDuplicate, onRemove }: LineEditorProps) {
  const fid = (field: string) => `line-${line.id}-${field}`;
  const isInferred = (field: DraftField) => line.inferred.includes(field);
  const errorFor = (field: DraftField) => (showErrors ? errors[field] : undefined);

  const numberField = (field: NumericField, suffix?: string) => (
    <Field
      id={fid(field)}
      label={FIELD_LABELS[field]}
      hint={NUMBER_HINTS[field]}
      error={errorFor(field)}
      inferred={isInferred(field)}
    >
      {(describedBy, invalid) => (
        <div className="relative">
          <input
            id={fid(field)}
            inputMode="numeric"
            autoComplete="off"
            value={line[field]}
            onChange={(e) => onChange(field, e.target.value)}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={`${inputClass(invalid, isInferred(field))} ${suffix ? "pr-8" : ""}`}
          />
          {suffix && (
            <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
              {suffix}
            </span>
          )}
        </div>
      )}
    </Field>
  );

  return (
    <fieldset className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <legend className="sr-only">Workload line {index + 1}</legend>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 sm:max-w-xs">
          <Field id={fid("label")} label={`Line ${index + 1} name`} inferred={isInferred("label")}>
            {(describedBy) => (
              <input
                id={fid("label")}
                value={line.label}
                maxLength={60}
                placeholder="e.g. Support chat"
                onChange={(e) => onChange("label", e.target.value)}
                aria-describedby={describedBy}
                className={inputClass(false, isInferred("label"))}
              />
            )}
          </Field>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onDuplicate} className="btn-secondary">
            Duplicate<span className="sr-only"> line {index + 1}</span>
          </button>
          {canRemove && (
            <button type="button" onClick={onRemove} className="btn-secondary text-red-700">
              Remove<span className="sr-only"> line {index + 1}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">
          <Field id={fid("modelId")} label="Current model" error={errorFor("modelId")} inferred={isInferred("modelId")}>
            {(describedBy, invalid) => (
              <select
                id={fid("modelId")}
                value={line.modelId}
                onChange={(e) => onChange("modelId", e.target.value)}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                className={inputClass(invalid, isInferred("modelId"))}
              >
                {PROVIDERS.map((p) => (
                  <optgroup key={p} label={PROVIDER_NAMES[p]}>
                    {MODELS.filter((m) => m.provider === p).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
          </Field>
        </div>

        <Field id={fid("taskType")} label={FIELD_LABELS.taskType} inferred={isInferred("taskType")}>
          {(describedBy) => (
            <select
              id={fid("taskType")}
              value={line.taskType}
              onChange={(e) => onChange("taskType", e.target.value)}
              aria-describedby={describedBy}
              className={inputClass(false, isInferred("taskType"))}
            >
              {TASK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TASK_LABELS[t]}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field id={fid("quality")} label={FIELD_LABELS.quality} inferred={isInferred("quality")}>
          {(describedBy) => (
            <select
              id={fid("quality")}
              value={line.quality}
              onChange={(e) => onChange("quality", e.target.value)}
              aria-describedby={describedBy}
              className={inputClass(false, isInferred("quality"))}
            >
              {QUALITY_REQUIREMENTS.map((q) => (
                <option key={q} value={q}>
                  {QUALITY_LABELS[q]}
                </option>
              ))}
            </select>
          )}
        </Field>

        {numberField("requestsPerMonth")}
        {numberField("inputTokens")}
        {numberField("outputTokens")}
        {numberField("cachedPrefixPct", "%")}
        {numberField("batchablePct", "%")}
      </div>
    </fieldset>
  );
}
