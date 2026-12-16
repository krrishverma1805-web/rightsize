import { ImageResponse } from "next/og";
import { formatCentsShort } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";
import type { StoredReport } from "@/lib/server/store";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * The preview card a shared link unfurls into. Big savings figure first:
 * it's the number that makes someone click.
 */
export function reportImage(report: StoredReport | null): ImageResponse {
  const r = report?.result;
  const annual = r ? formatCentsShort((r.currentCents - r.optimisedCents) * 12) : null;
  const lineCount = report?.workload.lines.length ?? 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0f172a",
          color: "white",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 700 }}>
          <div style={{ width: 20, height: 20, borderRadius: 6, background: "#34d399" }} />
          {SITE_NAME}
        </div>
        {r && annual ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, color: "#94a3b8" }}>This LLM bill could save</div>
            <div style={{ display: "flex", alignItems: "flex-end", color: "#34d399" }}>
              <div style={{ fontSize: 150, fontWeight: 800, lineHeight: 1.05, letterSpacing: -4 }}>{annual}</div>
              <div style={{ fontSize: 56, color: "#a7f3d0", marginLeft: 16, marginBottom: 24 }}>/year</div>
            </div>
            <div style={{ fontSize: 36, color: "#e2e8f0", marginTop: 8 }}>
              {`${formatCentsShort(r.currentCents)}/mo today → ${formatCentsShort(r.optimisedCents)}/mo optimised`}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 72, fontWeight: 800 }}>Your LLM bill, minus the models you don&apos;t need.</div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#94a3b8" }}>
          <span>{lineCount > 0 ? `${lineCount} workload line${lineCount > 1 ? "s" : ""} · deterministic pricing` : "Free LLM cost optimizer"}</span>
          <span>Price your own workload →</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
