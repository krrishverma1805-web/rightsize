import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { modelTiersMarkdown, pricingSourcesMarkdown } from "@/lib/docs/generate";

const root = join(__dirname, "..");

describe("generated documents", () => {
  it("PRICING_SOURCES.md matches the catalogue the engine uses", () => {
    expect(readFileSync(join(root, "PRICING_SOURCES.md"), "utf8")).toBe(pricingSourcesMarkdown());
  });

  it("MODEL_TIERS.md matches the tier table the engine uses", () => {
    expect(readFileSync(join(root, "MODEL_TIERS.md"), "utf8")).toBe(modelTiersMarkdown());
  });
});
