import { getModel } from "@/data/models";
import { TIER_LABELS } from "@/lib/engine/tiers";
import { COMMITTED_DISCOUNT } from "@/lib/engine/optimize";
import type { LineResult, ReportResult, Workload, WorkloadLine } from "@/lib/engine/types";
import { formatCents, formatCentsShort, formatCount, formatPricePerM } from "@/lib/format";
import { LeverChart } from "./LeverChart";

const REPO = "https://github.com/krrishverma1805-web/rightsize/blob/main";

/**
 * The report. Pure render from the engine output, so the same component
 * serves the live result and the public share page.
 */
export function Results({
  result,
  workload,
  shared = false,
}: {
  result: ReportResult;
  workload: Workload;
  /** On the public page there is no lead form under the report. */
  shared?: boolean;
}) {
  const monthlySaving = result.currentCents - result.optimisedCents;
  const linesById = new Map(workload.lines.map((l) => [l.id, l]));

  return (
    <div className="flex flex-col gap-8">
      <Headline result={result} monthlySaving={monthlySaving} />

      {result.efficient ? (
        <div className="rounded-2xl border border-line bg-paper p-5">
          <h3 className="text-base font-semibold">Your setup is already efficient</h3>
          <p className="mt-1 text-sm text-muted">
            We found less than $50 a month to save with the levers you control, so we won&apos;t pretend otherwise.
            {shared
              ? "Run your own report to get price-drop alerts for your stack."
              : "Leave your email below and we'll tell you when prices drop for the models you use."}
          </p>
        </div>
      ) : null}

      {result.meterlineFit && (
        <div className="rounded-2xl bg-ink p-6 text-white">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-300">Meterline</p>
          <h3 className="mt-2 text-xl font-semibold">
            Capture {formatCentsShort(result.currentCents - result.withCommittedCents)} a month without rewriting your
            stack
          </h3>
          <p className="mt-2 max-w-2xl text-sm text-slate-200">
            Meterline&apos;s routing gateway applies the downgrade and routing for you, request by request, and its
            committed-use capacity takes a further {Math.round(COMMITTED_DISCOUNT * 100)}% off list price.{" "}
            {shared
              ? "Run your own report to book a call with a Meterline engineer."
              : "Book a call below and a Meterline engineer will walk through this report with you."}
          </p>
        </div>
      )}

      <LeverChart savings={result.savings} />

      <section aria-labelledby="breakdown-heading" className="flex flex-col gap-4">
        <h3 id="breakdown-heading" className="text-lg font-semibold">
          Line by line
        </h3>
        {result.lines.map((line) => (
          <LineCard key={line.lineId} line={line} input={linesById.get(line.lineId)} />
        ))}
      </section>

      <Method result={result} workload={workload} />
    </div>
  );
}

function Headline({ result, monthlySaving }: { result: ReportResult; monthlySaving: number }) {
  const pct = result.currentCents > 0 ? Math.round((monthlySaving / result.currentCents) * 100) : 0;
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
      <Stat label="You spend today" value={formatCentsShort(result.currentCents)} sub="per month" />
      <Stat
        label="Optimised spend"
        value={formatCentsShort(result.optimisedCents)}
        sub={`per month, ${pct}% less`}
      />
      <Stat
        label="Annual savings"
        value={formatCentsShort(monthlySaving * 12)}
        sub="monthly saving × 12"
        highlight
      />
      <p className="bg-white px-5 py-3 text-sm text-muted sm:col-span-3">
        With Meterline&apos;s committed capacity on top ({Math.round(COMMITTED_DISCOUNT * 100)}% off list, an assumption),
        spend drops to <span className="font-semibold text-ink tabular">{formatCents(result.withCommittedCents)}</span> a
        month.
      </p>
    </div>
  );
}

function Stat({ label, value, sub, highlight }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 p-5 ${highlight ? "bg-brand-soft" : "bg-white"}`}>
      <span className="text-sm font-medium text-muted">{label}</span>
      <span className={`text-3xl font-semibold tracking-tight tabular sm:text-4xl ${highlight ? "text-brand" : ""}`}>
        {value}
      </span>
      <span className="text-xs text-muted">{sub}</span>
    </div>
  );
}

function LineCard({ line, input }: { line: LineResult; input: WorkloadLine | undefined }) {
  const current = getModel(line.currentModelId);
  const recommended = getModel(line.recommendedModelId);
  const routed = line.routingModelId ? getModel(line.routingModelId) : null;
  const total = line.stages[0] - line.stages[4];

  const change = [
    recommended.id !== current.id ? `Switch to ${recommended.name}` : `Stay on ${current.name}`,
    line.savings.caching > 0 && "turn on prompt caching",
    line.savings.batch > 0 && "batch the deferrable share",
    routed && `route easy requests to ${routed.name}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <article className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-base font-semibold">{line.label}</h4>
        {input && (
          <p className="text-xs text-muted tabular">
            {formatCount(input.requestsPerMonth)} requests/mo · {formatCount(input.inputTokens)} in ·{" "}
            {formatCount(input.outputTokens)} out
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-center">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Today</p>
          <p className="font-medium">{current.name}</p>
          <p className="text-sm tabular">{formatCents(line.stages[0])}/mo</p>
        </div>
        <span aria-hidden className="hidden text-muted sm:block">
          →
        </span>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Recommended</p>
          <p className="font-medium">{change}</p>
          <p className="text-sm tabular">{formatCents(line.stages[4])}/mo</p>
        </div>
        <div className="rounded-xl bg-brand-soft px-4 py-2 text-right">
          <p className="text-xs font-medium text-brand">Saves</p>
          <p className="text-lg font-semibold text-brand tabular">{formatCents(total)}/mo</p>
        </div>
      </div>

      <p className="mt-4 text-sm text-ink">{line.reason}</p>

      {line.options.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="sr-only">Top {line.options.length} model options for {line.label}</caption>
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">Option</th>
                <th scope="col" className="py-2 pr-3 font-medium">Price per 1M (in / out)</th>
                <th scope="col" className="py-2 pr-3 font-medium">Tier</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Monthly</th>
                <th scope="col" className="py-2 font-medium">Trade-off</th>
              </tr>
            </thead>
            <tbody>
              {line.options.map((o) => {
                const m = getModel(o.modelId);
                return (
                  <tr key={o.modelId} className="border-b border-line last:border-0 align-top">
                    <th scope="row" className="py-2 pr-3 font-medium">{m.name}</th>
                    <td className="py-2 pr-3 tabular">
                      {formatPricePerM(m.prices.input)} / {formatPricePerM(m.prices.output)}
                    </td>
                    <td className="py-2 pr-3">{TIER_LABELS[o.tier]}</td>
                    <td className="py-2 pr-3 text-right tabular">{formatCents(o.monthlyCents)}</td>
                    <td className="py-2 text-muted">{o.tradeOff}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {line.notes.length > 0 && (
        <ul className="mt-3 list-disc pl-5 text-xs text-muted">
          {line.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function Method({ result, workload }: { result: ReportResult; workload: Workload }) {
  return (
    <section aria-labelledby="method-heading" className="rounded-2xl border border-line bg-paper p-5 text-sm text-muted">
      <h3 id="method-heading" className="text-base font-semibold text-ink">
        How we worked this out
      </h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          <strong className="text-ink">Today&apos;s cost</strong> uses each model&apos;s published per-token price, plus
          any caching the provider applies automatically. We assume you don&apos;t use batch or opt-in caching yet.
        </li>
        <li>
          <strong className="text-ink">Downgrade</strong> moves each line to the cheapest model whose quality tier meets
          your requirement for that task. It goes first because it changes the price every other lever multiplies.
        </li>
        <li>
          <strong className="text-ink">Caching</strong> is priced on the model you&apos;d actually run, with a{" "}
          {workload.assumptions.cacheHitRatePct}% hit rate; misses pay the provider&apos;s cache-write premium.
        </li>
        <li>
          <strong className="text-ink">Batch</strong> applies the provider&apos;s batch price to the share you said can
          wait 24 hours, and is skipped where it would cost more than caching.
        </li>
        <li>
          <strong className="text-ink">Routing</strong> sends {workload.assumptions.routingSharePct}% of requests to the
          cheapest model rated for the task, a conservative guess at the share of easy requests in a typical workload.
          Never applied to &ldquo;must stay frontier&rdquo; lines.
        </li>
        <li>
          <strong className="text-ink">Meterline</strong> committed capacity is modelled as a flat{" "}
          {Math.round(COMMITTED_DISCOUNT * 100)}% off list, shown separately.
        </li>
      </ol>
      <p className="mt-3">
        Prices checked {result.pricesChecked}, USD, no tax. Sources:{" "}
        <a className="font-medium text-brand underline underline-offset-4" href={`${REPO}/PRICING_SOURCES.md`}>
          pricing
        </a>{" "}
        and{" "}
        <a className="font-medium text-brand underline underline-offset-4" href={`${REPO}/MODEL_TIERS.md`}>
          quality tiers
        </a>
        .
      </p>
    </section>
  );
}
