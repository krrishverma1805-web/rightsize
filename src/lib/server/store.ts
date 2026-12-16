import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ReportResult, Workload } from "@/lib/engine/types";
import type { LeadInput } from "@/lib/leads/schema";
import { supabaseConfig } from "./env";

/**
 * Everything the server persists goes through this interface: reports, leads,
 * rate-limit counters and the LLM spend counter. Production uses Supabase
 * (Postgres); local development and tests fall back to memory.
 */

export interface StoredReport {
  id: string;
  createdAt: string;
  workload: Workload;
  result: ReportResult;
}

export type NewLead = Omit<LeadInput, "website">;

export interface Store {
  readonly kind: "supabase" | "memory";
  saveReport(report: StoredReport): Promise<void>;
  getReport(id: string): Promise<StoredReport | null>;
  saveLead(lead: NewLead): Promise<void>;
  /** Count a hit in a fixed window; true while the bucket is within its limit. */
  hitRateLimit(bucket: string, windowSeconds: number, limit: number): Promise<boolean>;
  /** Atomically add to today's (UTC) LLM spend if it stays within the cap. */
  reserveSpend(amountUsd: number, capUsd: number): Promise<boolean>;
  /** Replace a reservation with what the call actually cost. */
  settleSpend(reservedUsd: number, actualUsd: number): Promise<void>;
}

// ------------------------------------------------------------------ memory

export class MemoryStore implements Store {
  readonly kind = "memory";
  private reports = new Map<string, StoredReport>();
  readonly leads: NewLead[] = [];
  private hits = new Map<string, number>();
  private spend = new Map<string, number>();

  async saveReport(report: StoredReport) {
    this.reports.set(report.id, report);
  }
  async getReport(id: string) {
    return this.reports.get(id) ?? null;
  }
  async saveLead(lead: NewLead) {
    this.leads.push(lead);
  }
  async hitRateLimit(bucket: string, windowSeconds: number, limit: number) {
    const window = Math.floor(Date.now() / 1000 / windowSeconds);
    const key = `${bucket}:${windowSeconds}:${window}`;
    const count = (this.hits.get(key) ?? 0) + 1;
    this.hits.set(key, count);
    return count <= limit;
  }
  async reserveSpend(amountUsd: number, capUsd: number) {
    const day = new Date().toISOString().slice(0, 10);
    const spent = this.spend.get(day) ?? 0;
    if (spent + amountUsd > capUsd) return false;
    this.spend.set(day, spent + amountUsd);
    return true;
  }
  async settleSpend(reservedUsd: number, actualUsd: number) {
    const day = new Date().toISOString().slice(0, 10);
    this.spend.set(day, (this.spend.get(day) ?? 0) - reservedUsd + actualUsd);
  }
  spentToday() {
    return this.spend.get(new Date().toISOString().slice(0, 10)) ?? 0;
  }
}

// ---------------------------------------------------------------- supabase

class SupabaseStore implements Store {
  readonly kind = "supabase";
  constructor(private db: SupabaseClient) {}

  async saveReport(report: StoredReport) {
    const { error } = await this.db.from("reports").insert({
      id: report.id,
      created_at: report.createdAt,
      workload: report.workload,
      result: report.result,
    });
    if (error) throw new Error(`saveReport: ${error.message}`);
  }

  async getReport(id: string) {
    const { data, error } = await this.db
      .from("reports")
      .select("id, created_at, workload, result")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`getReport: ${error.message}`);
    if (!data) return null;
    return { id: data.id, createdAt: data.created_at, workload: data.workload, result: data.result };
  }

  async saveLead(lead: NewLead) {
    const { error } = await this.db.from("leads").insert({
      report_id: lead.reportId,
      kind: lead.kind,
      email: lead.email,
      company: lead.company,
      role: lead.role,
      spend_band: lead.spendBand,
      wants_call: lead.wantsCall,
    });
    if (error) throw new Error(`saveLead: ${error.message}`);
  }

  async hitRateLimit(bucket: string, windowSeconds: number, limit: number) {
    const { data, error } = await this.db.rpc("hit_rate_limit", {
      p_bucket: bucket,
      p_window_seconds: windowSeconds,
      p_limit: limit,
    });
    if (error) throw new Error(`hitRateLimit: ${error.message}`);
    return data === true;
  }

  async reserveSpend(amountUsd: number, capUsd: number) {
    const { data, error } = await this.db.rpc("reserve_llm_spend", { p_amount: amountUsd, p_cap: capUsd });
    if (error) throw new Error(`reserveSpend: ${error.message}`);
    return data === true;
  }

  async settleSpend(reservedUsd: number, actualUsd: number) {
    const { error } = await this.db.rpc("settle_llm_spend", { p_reserved: reservedUsd, p_actual: actualUsd });
    if (error) throw new Error(`settleSpend: ${error.message}`);
  }
}

// ----------------------------------------------------------------- factory

let cached: Store | null | undefined;

/**
 * Supabase when configured. Memory only outside production, so a deployment
 * missing its database fails closed (no AI calls, no lost leads) instead of
 * silently keeping data in one serverless instance.
 */
export function getStore(): Store | null {
  if (cached !== undefined) return cached;
  const config = supabaseConfig();
  if (config) {
    cached = new SupabaseStore(
      createClient(config.url, config.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }),
    );
  } else if (process.env.NODE_ENV !== "production") {
    // Route handlers and pages are bundled separately, so each gets its own
    // copy of this module. Keep the dev store on globalThis so they share it.
    const g = globalThis as { __rightsizeMemoryStore?: MemoryStore };
    g.__rightsizeMemoryStore ??= new MemoryStore();
    cached = g.__rightsizeMemoryStore;
  } else {
    cached = null;
  }
  return cached;
}

/** Test hook. */
export function setStoreForTests(store: Store | null) {
  cached = store;
}
