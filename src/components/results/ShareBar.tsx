"use client";

import { useState } from "react";

export type ShareState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; id: string }
  | { status: "unavailable"; message?: string };

export function ShareBar({ share }: { share: ShareState }) {
  const [copied, setCopied] = useState(false);

  if (share.status === "idle") return null;
  if (share.status === "saving") {
    return (
      <p role="status" className="text-sm text-muted">
        Creating your shareable link…
      </p>
    );
  }
  if (share.status === "unavailable") {
    return (
      <p role="status" className="rounded-xl border border-line bg-paper p-3 text-sm text-muted">
        {share.message ?? "We couldn't create a shareable link right now. Your report below is complete."}
      </p>
    );
  }

  const url = `${window.location.origin}/r/${share.id}`;
  const tweet = `https://x.com/intent/post?url=${encodeURIComponent(url)}&text=${encodeURIComponent(
    "Ran our LLM bill through Rightsize:",
  )}`;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-paper p-3">
      <label htmlFor="share-url" className="text-sm font-medium">
        Public link
      </label>
      <input
        id="share-url"
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm"
      />
      <button
        type="button"
        className="btn-secondary"
        onClick={async () => {
          await navigator.clipboard?.writeText(url);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
      <a href={tweet} target="_blank" rel="noopener noreferrer" className="btn-secondary">
        Share on X
      </a>
      <p className="w-full text-xs text-muted">
        The public page shows models, volumes and savings. Your email and company are never on it.
      </p>
    </div>
  );
}
