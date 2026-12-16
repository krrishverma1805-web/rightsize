import "server-only";
import { createHash } from "node:crypto";
import type { Store } from "./store";

/**
 * Visitor IP, hashed with a server-side salt before it is used as a
 * rate-limit key, so raw IPs never reach the database.
 */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  const salt = process.env.IP_HASH_SALT ?? "rightsize-dev";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export interface Limit {
  windowSeconds: number;
  limit: number;
}

/** Per-IP limits, separate for each endpoint (the brief asks for both). */
export const LIMITS_BY_ROUTE = {
  intake: [
    { windowSeconds: 60, limit: 3 },
    { windowSeconds: 86_400, limit: 20 },
  ],
  reports: [{ windowSeconds: 3_600, limit: 60 }],
  leads: [
    { windowSeconds: 600, limit: 5 },
    { windowSeconds: 86_400, limit: 20 },
  ],
} satisfies Record<string, Limit[]>;

export async function withinLimits(store: Store, route: keyof typeof LIMITS_BY_ROUTE, key: string): Promise<boolean> {
  for (const { windowSeconds, limit } of LIMITS_BY_ROUTE[route]) {
    if (!(await store.hitRateLimit(`${route}:${key}`, windowSeconds, limit))) return false;
  }
  return true;
}

/** Read a JSON body with a byte ceiling, before any parsing. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new BodyTooLarge();
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new BodyTooLarge();
  return JSON.parse(text);
}

export class BodyTooLarge extends Error {}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
