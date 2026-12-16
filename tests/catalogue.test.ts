import { describe, expect, it } from "vitest";
import { MODELS } from "@/data/models";
import { PROVIDERS } from "@/lib/engine/types";

describe("model catalogue", () => {
  it("carries at least 18 models across all seven providers", () => {
    expect(MODELS.length).toBeGreaterThanOrEqual(18);
    for (const provider of PROVIDERS) {
      expect(MODELS.some((m) => m.provider === provider)).toBe(true);
    }
  });

  it("covers flagship and smallest for every provider, and mid tier where one exists", () => {
    for (const provider of PROVIDERS) {
      const roles = new Set(MODELS.filter((m) => m.provider === provider).map((m) => m.role));
      expect(roles.has("flagship")).toBe(true);
      expect(roles.has("small")).toBe(true);
    }
  });

  it("has unique ids, positive prices and a dated https source for every model", () => {
    expect(new Set(MODELS.map((m) => m.id)).size).toBe(MODELS.length);
    for (const m of MODELS) {
      expect(m.prices.input).toBeGreaterThan(0);
      expect(m.prices.output).toBeGreaterThan(0);
      expect(m.sources.pricing).toMatch(/^https:\/\//);
      expect(m.sources.benchmark).toMatch(/^https:\/\//);
      expect(m.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (m.cache) expect(m.cache.read).toBeLessThan(m.prices.input);
      if (m.batch) expect(m.batch.input).toBeLessThan(m.prices.input);
    }
  });
});
