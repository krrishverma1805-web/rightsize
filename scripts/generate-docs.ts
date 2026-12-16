import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { modelTiersMarkdown, pricingSourcesMarkdown } from "../src/lib/docs/generate";

const root = join(__dirname, "..");

writeFileSync(join(root, "PRICING_SOURCES.md"), pricingSourcesMarkdown());
writeFileSync(join(root, "MODEL_TIERS.md"), modelTiersMarkdown());

console.log("Wrote PRICING_SOURCES.md and MODEL_TIERS.md");
