import { describe, expect, it } from "vitest";
import { LETTER_TYPES_2027, TEMPLATE_2027 } from "@/lib/numbering-2027/catalog";
import { buildTypeGuide, CHOOSE_STEPS, NAME_TO_CODE, TYPE_GUIDE_SPECS } from "@/lib/numbering-2027/letter-type-guide";

describe("letter type guide", () => {
  const guide = buildTypeGuide(TEMPLATE_2027, 2027, 1);
  const codes = LETTER_TYPES_2027.map((t) => t.code);

  it("explains every 2027 letter type exactly once", () => {
    expect(TYPE_GUIDE_SPECS.map((s) => s.code).sort()).toEqual([...codes].sort());
  });

  it("gives each type a definition, uses, mix-ups and at least two examples", () => {
    for (const t of guide) {
      expect(t.what.length).toBeGreaterThan(20);
      expect(t.useFor.length).toBeGreaterThan(0);
      expect(t.notFor.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("renders example numbers with the unit's layout", () => {
    const n = (code: string) => guide.find((t) => t.code === code)!.examples.map((e) => e.number);
    expect(n("INT")).toContain("12/INT/111.0/UNIGA/I/2027");
    expect(n("INT")).toContain("2/INT/101/UNIGA/I/2027");
    expect(n("INT")).toContain("3/021/INT/FTI/UNIGA/I/2027");
    expect(n("EKS")).toContain("45/EKS/FEB/UNIGA/I/2027");
    expect(n("SK")).toContain("17/SK/YAS/I/2027");
    expect(n("PKS-TD")).toContain("1/033/PKS-TD/FISB/UNIGA/I/2027");
  });

  it("only points to real codes when it says what to use instead", () => {
    const ok = new Set([...codes, "tidak diberi nomor"]);
    for (const t of guide) for (const [, c] of t.notFor) expect(ok.has(c)).toBe(true);
    for (const [, , c] of NAME_TO_CODE) for (const part of c.split(" / ")) expect([...ok, "tanpa nomor"]).toContain(part);
    expect(CHOOSE_STEPS.at(-1)![1]).toContain("INT");
  });

  it("keeps every example number unique", () => {
    const all = guide.flatMap((t) => t.examples.map((e) => e.number));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("type guide examples follow aturan titik (11–12 Des 2026)", () => {
  it("uses the UNIGA code only for SK, SE, MOU and PKS; other Rektor letters carry unit.0", async () => {
    const { buildTypeGuide } = await import("@/lib/numbering-2027/letter-type-guide");
    const { isRektorRootOnlyType } = await import("@/lib/signer");
    for (const t of buildTypeGuide("[SEQ]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]", 2027)) {
      for (const e of t.examples) {
        if (e.unitCode === "UNIGA") {
          expect(isRektorRootOnlyType(t.code), `${t.code}: ${e.letter}`).toBe(true);
        }
        if (e.signer === "Rektor" && !isRektorRootOnlyType(t.code)) {
          expect(e.signedBy, `${t.code}: ${e.letter}`).toBe("REKTOR");
          expect(e.number).toMatch(/\/\d{3}\.0\/UNIGA\//);
        }
      }
    }
  });
});
