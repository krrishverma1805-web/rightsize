import { formatCents } from "@/lib/format";
import type { Lever } from "@/lib/engine/types";

const SELF_SERVE: { lever: Exclude<Lever, "committed">; label: string; color: string }[] = [
  { lever: "downgrade", label: "Model downgrade", color: "bg-emerald-700" },
  { lever: "caching", label: "Prompt caching", color: "bg-teal-600" },
  { lever: "batch", label: "Batch pricing", color: "bg-sky-700" },
  { lever: "routing", label: "Routing easy requests", color: "bg-indigo-600" },
];

/**
 * Horizontal bars, plain HTML: no chart library on the critical path, and it
 * stays legible when cropped into a screenshot. Meterline's discount is shown
 * apart from the four levers the customer controls.
 */
export function LeverChart({ savings }: { savings: Record<Lever, number> }) {
  const max = Math.max(1, ...SELF_SERVE.map((s) => savings[s.lever]), savings.committed);

  return (
    <figure className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <figcaption className="text-base font-semibold">Where the monthly saving comes from</figcaption>
      <p className="mt-1 text-sm text-muted">
        Applied in this order, each on what the previous one left: downgrade, then caching, then batch, then routing.
      </p>
      <dl className="mt-5 flex flex-col gap-3">
        {SELF_SERVE.map(({ lever, label, color }) => (
          <Bar key={lever} label={label} cents={savings[lever]} max={max} color={color} />
        ))}
      </dl>
      <div className="mt-5 border-t border-dashed border-line pt-4">
        <dl>
          <Bar
            label="Meterline committed capacity (20% off list, assumed)"
            cents={savings.committed}
            max={max}
            color="bg-amber-500"
          />
        </dl>
        <p className="mt-2 text-xs text-muted">
          Not a lever you control: Meterline&apos;s discount on top of everything above.
        </p>
      </div>
    </figure>
  );
}

function Bar({ label, cents, max, color }: { label: string; cents: number; max: number; color: string }) {
  const width = cents > 0 ? Math.max(1.5, (cents / max) * 100) : 0;
  return (
    <div className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3 sm:grid-cols-[minmax(0,14rem)_1fr]">
      <dt className="text-sm text-ink">{label}</dt>
      <dd className="flex items-center gap-3">
        <span className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <span className={`block h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
        </span>
        <span className="w-24 text-right text-sm font-semibold tabular">{formatCents(cents)}</span>
      </dd>
    </div>
  );
}
