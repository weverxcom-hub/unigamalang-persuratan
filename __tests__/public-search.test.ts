import { describe, it, expect } from "vitest";
import { isPublicSearchType } from "@/lib/public-search";

describe("isPublicSearchType", () => {
  it("accepts SK and Surat Edaran, old and new codes", () => {
    expect(isPublicSearchType("SK")).toBe(true);
    expect(isPublicSearchType("SE")).toBe(true);
    expect(isPublicSearchType("EDAR")).toBe(true);
    expect(isPublicSearchType("sk")).toBe(true);
  });

  it("refuses every other type and empty values", () => {
    for (const code of ["ST", "INT", "EKS", "PKS-MT", "MOU-TD", "SPG", "", null, undefined]) {
      expect(isPublicSearchType(code)).toBe(false);
    }
  });
});
