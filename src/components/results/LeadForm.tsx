"use client";

import { useState } from "react";
import { SPEND_BANDS } from "@/lib/leads/schema";

interface LeadFormProps {
  /** Null until the report has been saved; the form waits for it. */
  reportId: string | null;
  variant: "report" | "price-alert";
  offerCall: boolean;
}

export function LeadForm({ reportId, variant, offerCall }: LeadFormProps) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const title =
    variant === "price-alert" ? "Tell me when prices drop for my stack" : "Email me this report";
  const blurb =
    variant === "price-alert"
      ? "We'll re-run your workload when a provider changes prices and email you only if your savings change."
      : "Get a link to this report in your inbox. Optional details help us make the next version more useful.";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reportId) return;
    setError(null);
    setState("sending");
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reportId,
          kind: variant,
          email: form.get("email"),
          company: form.get("company"),
          role: form.get("role"),
          spendBand: form.get("spendBand") || undefined,
          wantsCall: form.get("wantsCall") === "on",
          website: form.get("website"),
        }),
      });
      const body = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !body.ok) {
        setError(body.message ?? "Something went wrong. Please try again.");
        setState("idle");
        return;
      }
      setState("sent");
    } catch {
      setError("We couldn't reach the server. Please try again.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <section role="status" className="rounded-2xl border border-brand/30 bg-brand-soft p-5">
        <h3 className="text-base font-semibold">You&apos;re on the list</h3>
        <p className="mt-1 text-sm text-muted">
          {variant === "price-alert"
            ? "We'll email you when prices move for your stack."
            : "Check your inbox for the link to this report."}
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="lead-heading" className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h3 id="lead-heading" className="text-base font-semibold">
        {title}
      </h3>
      <p className="mt-1 text-sm text-muted">{blurb}</p>
      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate={false}>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label htmlFor="lead-email" className="text-sm font-medium">
            Work email <span className="text-red-700">*</span>
          </label>
          <input id="lead-email" name="email" type="email" required maxLength={254} autoComplete="email" className="lead-input" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="lead-company" className="text-sm font-medium">
            Company <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="lead-company" name="company" maxLength={120} autoComplete="organization" className="lead-input" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="lead-role" className="text-sm font-medium">
            Role <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="lead-role" name="role" maxLength={120} autoComplete="organization-title" className="lead-input" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="lead-spend" className="text-sm font-medium">
            Monthly LLM spend <span className="font-normal text-muted">(optional)</span>
          </label>
          <select id="lead-spend" name="spendBand" defaultValue="" className="lead-input">
            <option value="">Prefer not to say</option>
            {SPEND_BANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
        {/* Honeypot: hidden from people and assistive tech, filled by naive bots. */}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="lead-website">Website</label>
          <input id="lead-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        {offerCall && (
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="wantsCall" className="mt-0.5 size-4 accent-brand" defaultChecked />
            <span>Book a 20-minute call with Meterline to go through this report</span>
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className="btn-primary" disabled={!reportId || state === "sending"}>
            {state === "sending" ? "Sending…" : variant === "price-alert" ? "Alert me" : "Email me the report"}
          </button>
          {!reportId && <span className="text-xs text-muted">Waiting for the report link…</span>}
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-red-700 sm:col-span-2">
            {error}
          </p>
        )}
        <p className="text-xs text-muted sm:col-span-2">
          We store your email to send this report and, if you ask, price alerts. Never shown on the public report.
        </p>
      </form>
    </section>
  );
}
