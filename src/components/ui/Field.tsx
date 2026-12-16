import type { ReactNode } from "react";

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** The AI intake guessed this value and the visitor hasn't changed it. */
  inferred?: boolean;
  children: (describedBy: string | undefined, invalid: boolean) => ReactNode;
}

/**
 * Label, hint, inline error and "AI guess" badge for one input. The input
 * itself is rendered by the caller so selects and text inputs share it.
 */
export function Field({ id, label, hint, error, inferred, children }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {inferred && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            AI guess
          </span>
        )}
      </div>
      {children(describedBy, Boolean(error))}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function inputClass(invalid: boolean, inferred?: boolean): string {
  const base =
    "h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink tabular shadow-xs transition-colors placeholder:text-slate-400";
  if (invalid) return `${base} border-red-500`;
  if (inferred) return `${base} border-amber-400 bg-amber-50`;
  return `${base} border-slate-300 hover:border-slate-400`;
}
