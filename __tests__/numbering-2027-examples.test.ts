import { describe, expect, it } from "vitest";
import { buildExamples, EXAMPLE_GROUPS } from "@/lib/numbering-2027/examples";
import { newUnitDefaultTemplate, TEMPLATE_2027, unitTemplate } from "@/lib/numbering-2027/catalog";
import { DEFAULT_FORMAT_TEMPLATE, renderFormat, splitTemplate } from "@/lib/format";

describe("2027 worked examples", () => {
  const rows = buildExamples(TEMPLATE_2027, 2027, 1);
  const byKey = (unit: string, type: string, signedBy?: string) =>
    rows.find((r) => r.unitCode === unit && r.typeCode === type && !r.insert && r.signedBy === signedBy)!;

  it("renders each layout the way the 9 December rule writes it", () => {
    expect(byKey("UNIGA", "SK").number).toBe("14/SK/UNIGA/I/2027");
    expect(byKey("YAS", "SK").number).toBe("17/SK/YAS/I/2027");
    expect(byKey("101", "ST").number).toBe("3/ST/101/UNIGA/I/2027");
    expect(byKey("111", "INT").number).toBe("7/INT/111/UNIGA/I/2027");
    expect(byKey("FEB", "ST").number).toBe("127/ST/FEB/UNIGA/I/2027");
    expect(byKey("011", "SK").number).toBe("11/011/SK/FEB/UNIGA/I/2027");
    expect(byKey("UNIGA", "MOU-TD").number).toBe("3/MOU-TD/UNIGA/I/2027");
  });

  it("puts the signer after a dot on the unit code (rapat 11 Des)", () => {
    expect(byKey("111", "EKS", "REKTOR").number).toBe("5/EKS/111.0/UNIGA/I/2027");
    expect(byKey("111", "INT", "REKTOR").number).toBe("12/INT/111.0/UNIGA/I/2027");
    expect(byKey("112", "EKS", "WR1").number).toBe("8/EKS/112.1/UNIGA/I/2027");
    expect(byKey("111", "EKS", "WR2").number).toBe("3/EKS/111.2/UNIGA/I/2027");
    // Internal letters never carry the bare UNIGA code.
    expect(rows.some((r) => r.typeCode === "INT" && r.unitCode === "UNIGA")).toBe(false);
  });

  it("writes sisipan numbers with the dot in the sequence slot", () => {
    const inserts = rows.filter((r) => r.insert).map((r) => r.number);
    expect(inserts).toEqual(["36.1/SK/UNIGA/I/2027", "11.2/011/SK/FEB/UNIGA/I/2027"]);
  });

  it("follows the month setting and covers every group", () => {
    const arabic = buildExamples(TEMPLATE_2027.replace("[ROMAN_MONTH]", "[MONTH]"), 2027, 3);
    expect(arabic[0].number).toBe("5/EKS/111.0/UNIGA/3/2027");
    expect(new Set(rows.map((r) => r.group))).toEqual(new Set(EXAMPLE_GROUPS));
    expect(new Set(rows.map((r) => r.number)).size).toBe(rows.length);
  });
});

describe("newUnitDefaultTemplate", () => {
  it("keeps the old default before the rule is applied", () => {
    expect(newUnitDefaultTemplate(null)).toBe(DEFAULT_FORMAT_TEMPLATE);
  });

  it("gives a new unit the applied 2027 layout", () => {
    const t = newUnitDefaultTemplate(TEMPLATE_2027);
    expect(renderFormat(t, { sequence: 3, unitCode: "211", letterTypeCode: "ST", month: 1, year: 2027 })).toBe(
      "3/ST/211/UNIGA/I/2027"
    );
  });
});

describe("sisipan form on 2027 templates", () => {
  const ctx = { unitCode: "012", letterTypeCode: "SKT", month: 12, year: 2026 };

  it("leaves only the sequence editable for a prodi, so 5.1 lands before the prodi code", () => {
    const { prefix, suffix } = splitTemplate(unitTemplate(TEMPLATE_2027, { kind: "prodi", faculty: "FEB" }), ctx);
    expect(prefix).toBe("");
    expect(`${prefix}5.1${suffix}`).toBe("5.1/012/SKT/FEB/UNIGA/XII/2026");
  });

  it("works the same for a unit and for the Rektor", () => {
    const unit = splitTemplate(unitTemplate(TEMPLATE_2027, { kind: "unit" }), { ...ctx, unitCode: "101", letterTypeCode: "ST" });
    expect(`${unit.prefix}36.1${unit.suffix}`).toBe("36.1/ST/101/UNIGA/XII/2026");
    const root = splitTemplate(TEMPLATE_2027, { ...ctx, unitCode: "UNIGA", letterTypeCode: "SK" });
    expect(`${root.prefix}36.1${root.suffix}`).toBe("36.1/SK/UNIGA/XII/2026");
  });
});
