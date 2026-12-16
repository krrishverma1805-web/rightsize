import "server-only";
import { formatCents } from "@/lib/format";
import { SITE_NAME, siteUrl } from "@/lib/site";
import type { StoredReport } from "./store";
import { emailConfig } from "./env";

/**
 * Transactional email through Resend's HTTP API (no SDK needed for one call).
 * Returns false instead of throwing: a lead is still saved if email fails.
 */
export async function sendReportEmail(
  to: string,
  report: StoredReport,
  kind: "report" | "price-alert",
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const config = emailConfig();
  if (!config) {
    console.warn("RESEND_API_KEY or EMAIL_FROM not set; skipping email");
    return false;
  }

  const url = `${siteUrl()}/r/${report.id}`;
  const monthly = report.result.currentCents - report.result.optimisedCents;
  const subject =
    kind === "price-alert"
      ? `${SITE_NAME}: we'll watch prices for your stack`
      : `Your ${SITE_NAME} report: ${formatCents(monthly * 12)} a year to save`;

  const lines = [
    kind === "price-alert"
      ? "Your setup is already efficient. We'll email you if a price change moves your numbers."
      : `You could save ${formatCents(monthly)} a month (${formatCents(monthly * 12)} a year) on your LLM bill.`,
    "",
    `Your report: ${url}`,
    "",
    "The public link shows models, volumes and savings only. Your email isn't on it.",
    "",
    `— ${SITE_NAME}`,
  ];

  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [to], subject, text: lines.join("\n") }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("Resend error", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (error) {
    console.error("Resend request failed", error);
    return false;
  }
}
