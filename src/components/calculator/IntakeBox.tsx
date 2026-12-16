"use client";

import { useState } from "react";
import type { IntakeResponse } from "@/lib/intake/schema";
import { newLineId, type DraftLine } from "@/lib/workload/draft";
import { LIMITS } from "@/lib/workload/schema";

const PLACEHOLDER =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const CLIENT_TIMEOUT_MS = 25_000;

interface IntakeBoxProps {
  enabled: boolean;
  description: string;
  onDescriptionChange: (value: string) => void;
  onExtracted: (lines: DraftLine[], notes: string) => void;
}

export function IntakeBox({ enabled, description, onDescriptionChange, onExtracted }: IntakeBoxProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ description }),
        signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
      });
      const body = (await res.json()) as IntakeResponse;
      if (!body.ok) {
        setError(body.message);
        return;
      }
      onExtracted(
        body.output.lines.map(({ inferred, ...line }) => ({
          ...line,
          id: newLineId(),
          requestsPerMonth: String(line.requestsPerMonth),
          inputTokens: String(line.inputTokens),
          outputTokens: String(line.outputTokens),
          cachedPrefixPct: String(line.cachedPrefixPct),
          batchablePct: String(line.batchablePct),
          inferred,
        })),
        body.output.notes,
      );
    } catch {
      setError("We couldn't reach the parser just now. Your description is kept; fill in the form below instead.");
    } finally {
      setPending(false);
    }
  }

  if (!enabled) {
    return (
      <section aria-labelledby="intake-heading" className="rounded-2xl border border-line bg-paper p-5">
        <h2 id="intake-heading" className="text-base font-semibold">
          Describe it in plain English
        </h2>
        <p className="mt-1 text-sm text-muted">
          The AI intake is switched off right now. The calculator works the same without it: fill in the form below.
        </p>
      </section>
    );
  }

  const remaining = LIMITS.description - description.length;

  return (
    <section aria-labelledby="intake-heading" className="rounded-2xl border border-brand/30 bg-brand-soft p-5">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div>
          <h2 id="intake-heading" className="text-base font-semibold">
            <label htmlFor="intake">Describe your workload in plain English</label>
          </h2>
          <p id="intake-hint" className="mt-1 text-sm text-muted">
            We&apos;ll turn it into the form below for you to check. Nothing is calculated until you confirm.
          </p>
        </div>
        <textarea
          id="intake"
          rows={3}
          maxLength={LIMITS.description}
          value={description}
          placeholder={PLACEHOLDER}
          onChange={(e) => onDescriptionChange(e.target.value)}
          aria-describedby={`intake-hint intake-count${error ? " intake-error" : ""}`}
          className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-ink shadow-xs placeholder:text-slate-500"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={pending || description.trim().length < 10}>
            {pending ? "Reading your description…" : "Fill the form for me"}
          </button>
          <span id="intake-count" className="text-xs text-muted tabular">
            {remaining} characters left
          </span>
        </div>
        {error && (
          <p id="intake-error" role="alert" className="rounded-lg bg-white p-3 text-sm text-red-800">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
