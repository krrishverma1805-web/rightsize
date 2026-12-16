export const SITE_NAME = "Rightsize";
export const SITE_TAGLINE = "Your LLM bill, minus the models you don't need.";
export const SITE_DESCRIPTION =
  "Describe your LLM workload in plain English. See what you spend today, which cheaper models meet your quality bar, and the pricing levers you're missing.";

/**
 * Absolute origin for emails and Open Graph URLs. Vercel exposes the
 * production hostname without a scheme, so we add it.
 */
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
