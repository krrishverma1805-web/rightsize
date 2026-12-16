import { describe, expect, it } from "vitest";
import { formatCents, formatCentsShort, formatCount, formatPricePerM } from "@/lib/format";

describe("formatting", () => {
  it("formats integer cents as dollars", () => {
    expect(formatCents(123456)).toBe("$1,234.56");
    expect(formatCents(5)).toBe("$0.05");
  });

  it("drops cents on large headline numbers", () => {
    expect(formatCentsShort(1_234_567)).toBe("$12,346");
    expect(formatCentsShort(9_999)).toBe("$99.99");
  });

  it("keeps sub-cent token prices readable", () => {
    expect(formatPricePerM(0.006)).toBe("$0.006");
    expect(formatPricePerM(8)).toBe("$8.00");
  });

  it("compacts big request counts", () => {
    expect(formatCount(200_000)).toBe("200K");
  });
});
