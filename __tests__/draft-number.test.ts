import { describe, expect, it } from "vitest";
import {
  DRAFT_NUMBER_LABEL,
  displayArchiveNumber,
  draftPlaceholderNumber,
  isDraftPlaceholderNumber,
} from "@/lib/draft-number";

describe("draftPlaceholderNumber", () => {
  it("looks like DRAF-XXXXXXXXXXXX", () => {
    expect(draftPlaceholderNumber()).toMatch(/^DRAF-[0-9A-F]{12}$/);
  });
  it("does not repeat", () => {
    const seen = new Set(Array.from({ length: 2000 }, () => draftPlaceholderNumber()));
    expect(seen.size).toBe(2000);
  });
});

describe("isDraftPlaceholderNumber", () => {
  it("recognises a placeholder", () => {
    expect(isDraftPlaceholderNumber(draftPlaceholderNumber())).toBe(true);
  });
  it("rejects real letter numbers in both formats", () => {
    expect(isDraftPlaceholderNumber("001/ST/UNIGA/XI/2026")).toBe(false);
    expect(isDraftPlaceholderNumber("12/UNIGA.WR1/ST/2027")).toBe(false);
  });
});

describe("displayArchiveNumber", () => {
  it("shows a readable label instead of the placeholder", () => {
    expect(displayArchiveNumber(draftPlaceholderNumber())).toBe(DRAFT_NUMBER_LABEL);
  });
  it("leaves real letter numbers unchanged", () => {
    expect(displayArchiveNumber("2/UNIGA.FEB/ST/XII/2026")).toBe("2/UNIGA.FEB/ST/XII/2026");
    expect(displayArchiveNumber("1.1/UNIGA.FEB/SU/XII/2026")).toBe("1.1/UNIGA.FEB/SU/XII/2026");
  });
});
