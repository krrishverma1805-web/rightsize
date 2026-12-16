import { describe, expect, it } from "vitest";
import { blankLine, draftToWorkload, exampleDraft, loadDraft, parseLine, saveDraft } from "@/lib/workload/draft";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("workload form validation", () => {
  it("rejects blank, zero, negative and non-numeric values with a message per field", () => {
    const line = { ...blankLine(), requestsPerMonth: "", inputTokens: "0", outputTokens: "-5", cachedPrefixPct: "abc" };
    const result = parseLine(line);
    expect(result.line).toBeNull();
    expect(result.errors).toMatchObject({
      requestsPerMonth: "Requests per month is required",
      inputTokens: "Input tokens must be at least 1",
      outputTokens: "Output tokens must be at least 1",
      cachedPrefixPct: "Repeated prefix must be a number",
    });
  });

  it("rejects percentages over 100 and unknown models", () => {
    const line = { ...blankLine(), requestsPerMonth: "10", inputTokens: "10", outputTokens: "10", batchablePct: "120", modelId: "gpt-4" };
    const result = parseLine(line);
    expect(result.errors?.batchablePct).toMatch(/above 100/);
    expect(result.errors?.modelId).toBe("Pick a model from the list");
  });

  it("accepts thousands separators and produces a workload only when every line is valid", () => {
    const draft = exampleDraft();
    draft.lines[0].requestsPerMonth = "120,000";
    expect(draftToWorkload(draft)?.lines[0].requestsPerMonth).toBe(120_000);

    draft.lines.push(blankLine());
    expect(draftToWorkload(draft)).toBeNull();
  });
});

describe("form persistence", () => {
  it("round-trips every field and added line through storage", () => {
    const storage = memoryStorage();
    const draft = exampleDraft();
    draft.lines.push({ ...blankLine(), label: "added mid-session", requestsPerMonth: "5" });
    draft.lines[0].inferred = ["inputTokens"];
    saveDraft(storage, draft);
    expect(loadDraft(storage)).toEqual(draft);
  });

  it("ignores corrupt storage instead of crashing", () => {
    const storage = memoryStorage();
    storage.setItem("rightsize:draft:v1", "{not json");
    expect(loadDraft(storage)).toBeNull();
  });
});
