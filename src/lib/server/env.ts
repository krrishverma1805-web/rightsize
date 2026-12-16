import "server-only";
import { findModel } from "@/data/models";
import type { Model } from "@/lib/engine/types";

/**
 * All server configuration in one place. Nothing here is ever sent to the
 * browser: no variable uses the NEXT_PUBLIC_ prefix except the site URL.
 */

/** The brief's hard ceiling. The configured cap may be lower, never higher. */
export const ABSOLUTE_DAILY_CAP_USD = 5;
const DEFAULT_DAILY_CAP_USD = 4;

export interface IntakeConfig {
  model: Model;
  baseUrl: string;
  apiKey: string;
  dailyCapUsd: number;
}

/**
 * The intake is on only when it is explicitly enabled AND fully configured.
 * A missing key or an unknown model id turns it off instead of failing late.
 */
export function intakeConfig(): IntakeConfig | null {
  if (process.env.INTAKE_ENABLED === "false") return null;
  const model = findModel(process.env.INTAKE_MODEL ?? "");
  const baseUrl = process.env.INTAKE_BASE_URL;
  const apiKey = process.env.INTAKE_API_KEY;
  if (!model || !baseUrl || !apiKey) return null;

  const configured = Number(process.env.LLM_DAILY_CAP_USD ?? DEFAULT_DAILY_CAP_USD);
  const dailyCapUsd = Number.isFinite(configured) && configured > 0
    ? Math.min(configured, ABSOLUTE_DAILY_CAP_USD)
    : DEFAULT_DAILY_CAP_USD;

  return { model, baseUrl: baseUrl.replace(/\/$/, ""), apiKey, dailyCapUsd };
}

export function supabaseConfig(): { url: string; serviceKey: string } | null {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && serviceKey ? { url, serviceKey } : null;
}

export function emailConfig(): { apiKey: string; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  return apiKey && from ? { apiKey, from } : null;
}
