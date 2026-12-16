"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Results } from "@/components/results/Results";
import { LeadForm } from "@/components/results/LeadForm";
import { ShareBar, type ShareState } from "@/components/results/ShareBar";
import { analyseWorkload } from "@/lib/engine/optimize";
import type { ReportResult, Workload } from "@/lib/engine/types";
import {
  blankLine,
  draftToWorkload,
  emptyDraft,
  exampleDraft,
  loadDraft,
  newLineId,
  parseLine,
  saveDraft,
  type Draft,
  type DraftField,
  type DraftLine,
} from "@/lib/workload/draft";
import { LIMITS } from "@/lib/workload/schema";
import { IntakeBox } from "./IntakeBox";
import { LineEditor } from "./LineEditor";

const subscribeNoop = () => () => {};

/** The form reads localStorage on first render, so it only renders in the browser. */
export function Calculator({ aiEnabled }: { aiEnabled: boolean }) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!isClient) {
    return <div className="h-96 animate-pulse rounded-2xl border border-line bg-paper" aria-hidden />;
  }
  return <CalculatorInner aiEnabled={aiEnabled} />;
}

function CalculatorInner({ aiEnabled }: { aiEnabled: boolean }) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft(window.localStorage) ?? emptyDraft());
  const [showErrors, setShowErrors] = useState(false);
  const [reviewNote, setReviewNote] = useState<string | null>(null);
  const [report, setReport] = useState<{ workload: Workload; result: ReportResult } | null>(null);
  const [share, setShare] = useState<ShareState>({ status: "idle" });
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => saveDraft(window.localStorage, draft), [draft]);

  useEffect(() => {
    if (report) resultsHeading.current?.focus();
  }, [report]);

  const parsed = useMemo(() => draft.lines.map(parseLine), [draft.lines]);
  const invalidCount = parsed.reduce((n, p) => n + (p.errors ? Object.keys(p.errors).length : 0), 0);

  function updateLine(id: string, field: DraftField, value: string) {
    setDraft((d) => ({
      ...d,
      lines: d.lines.map((l) =>
        l.id === id ? { ...l, [field]: value, inferred: l.inferred.filter((f) => f !== field) } : l,
      ),
    }));
  }

  function setLines(lines: DraftLine[]) {
    setDraft((d) => ({ ...d, lines }));
  }

  function calculate() {
    const workload = draftToWorkload(draft);
    if (!workload) {
      setShowErrors(true);
      return;
    }
    setReviewNote(null);
    setReport({ workload, result: analyseWorkload(workload) });
    void saveReport(workload);
  }

  async function saveReport(workload: Workload) {
    setShare({ status: "saving" });
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workload }),
      });
      const body = (await res.json()) as { id?: string; message?: string };
      if (res.ok && body.id) setShare({ status: "saved", id: body.id });
      else setShare({ status: "unavailable", message: body.message });
    } catch {
      setShare({ status: "unavailable" });
    }
  }

  if (report) {
    return (
      <section aria-labelledby="results-heading" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="results-heading" ref={resultsHeading} tabIndex={-1} className="text-2xl font-semibold tracking-tight">
            Your report
          </h2>
          <button type="button" className="btn-secondary" onClick={() => setReport(null)}>
            ← Edit workload
          </button>
        </div>
        <ShareBar share={share} />
        <Results result={report.result} workload={report.workload} />
        <LeadForm
          reportId={share.status === "saved" ? share.id : null}
          variant={report.result.efficient ? "price-alert" : "report"}
          offerCall={report.result.meterlineFit}
        />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <IntakeBox
        enabled={aiEnabled}
        description={draft.description}
        onDescriptionChange={(description) => setDraft((d) => ({ ...d, description }))}
        onExtracted={(lines, notes) => {
          setLines(lines);
          setShowErrors(true);
          setReviewNote(notes);
        }}
      />

      <section aria-labelledby="form-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="form-heading" className="text-xl font-semibold tracking-tight">
              Your workload
            </h2>
            <p className="mt-1 text-sm text-muted">One line per model you run. Prices are USD, before tax.</p>
          </div>
          <button
            type="button"
            className="text-sm font-medium text-brand underline underline-offset-4"
            onClick={() => {
              setDraft(exampleDraft());
              setShowErrors(false);
              setReviewNote(null);
            }}
          >
            Load an example
          </button>
        </div>

        {reviewNote !== null && (
          <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-semibold">Check these values before we calculate anything.</p>
            <p className="mt-1">
              Fields marked <span className="font-semibold">AI guess</span> were inferred from your description. Edit
              anything that looks off, then press Calculate.
            </p>
            {reviewNote && <p className="mt-2 text-amber-900">Note from the parser: {reviewNote}</p>}
          </div>
        )}

        {draft.lines.map((line, i) => (
          <LineEditor
            key={line.id}
            line={line}
            index={i}
            errors={parsed[i].errors ?? {}}
            showErrors={showErrors || line.inferred.length > 0}
            canRemove={draft.lines.length > 1}
            onChange={(field, value) => updateLine(line.id, field, value)}
            onDuplicate={() => {
              const copy = { ...line, id: newLineId(), label: line.label ? `${line.label} (copy)` : "" };
              setLines([...draft.lines.slice(0, i + 1), copy, ...draft.lines.slice(i + 1)]);
            }}
            onRemove={() => setLines(draft.lines.filter((l) => l.id !== line.id))}
          />
        ))}

        <div>
          <button
            type="button"
            className="btn-secondary"
            disabled={draft.lines.length >= LIMITS.lines}
            onClick={() => setLines([...draft.lines, blankLine()])}
          >
            + Add another line
          </button>
        </div>

        <details className="rounded-2xl border border-line bg-paper p-5">
          <summary className="cursor-pointer text-sm font-semibold">Assumptions (routing share, cache hit rate)</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <AssumptionInput
              id="routing-share"
              label="Share of requests easy enough for a small model"
              hint="Default 30%. Applied only to lines that aren't 'must stay frontier'."
              value={draft.assumptions.routingSharePct}
              onChange={(v) => setDraft((d) => ({ ...d, assumptions: { ...d.assumptions, routingSharePct: v } }))}
            />
            <AssumptionInput
              id="cache-hit"
              label="Cache hit rate on the repeated prefix"
              hint="Default 80%. Misses pay the provider's cache write price."
              value={draft.assumptions.cacheHitRatePct}
              onChange={(v) => setDraft((d) => ({ ...d, assumptions: { ...d.assumptions, cacheHitRatePct: v } }))}
            />
          </div>
        </details>

        <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center gap-4 border-t border-line bg-white/95 px-5 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
          <button type="button" className="btn-primary" disabled={invalidCount > 0} onClick={calculate}>
            {reviewNote !== null ? "Looks right — calculate" : "Calculate savings"}
          </button>
          {invalidCount > 0 && (
            <p className="text-sm text-muted" aria-live="polite">
              {invalidCount} {invalidCount === 1 ? "field needs" : "fields need"} a value.{" "}
              {!showErrors && (
                <button type="button" className="font-medium text-brand underline underline-offset-4" onClick={() => setShowErrors(true)}>
                  Show me
                </button>
              )}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function AssumptionInput(props: {
  id: string;
  label: string;
  hint: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="text-sm font-medium">
        {props.label}: <span className="tabular">{props.value}%</span>
      </label>
      <input
        id={props.id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={props.value}
        aria-describedby={`${props.id}-hint`}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="accent-brand"
      />
      <p id={`${props.id}-hint`} className="text-xs text-muted">
        {props.hint}
      </p>
    </div>
  );
}
