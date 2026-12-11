import { describe, expect, it } from "vitest";
import { buildExamples, EXAMPLE_GROUPS } from "@/lib/numbering-2027/examples";
import { newUnitDefaultTemplate, TEMPLATE_2027 } from "@/lib/numbering-2027/catalog";
import { DEFAULT_FORMAT_TEMPLATE, renderFormat } from "@/lib/format";

describe("2027 worked examples", () => {
  const rows = buildExamples(TEMPLATE_2027, 2027, 1);
  const byKey = (unit: string, type: string) => rows.find((r) => r.unitCode === unit && r.typeCode === type && !r.insert)!;

  it("renders each layout the way the 9 December rule writes it", () => {
    expect(byKey("UNIGA", "EKS").number).toBe("5/EKS/UNIGA/I/2027");
    expect(byKey("YAS", "SK").number).toBe("17/SK/YAS/I/2027");
    expect(byKey("101", "ST").number).toBe("3/ST/101/UNIGA/I/2027");
    expect(byKey("111", "INT").number).toBe("7/INT/111/UNIGA/I/2027");
    expect(byKey("FEB", "ST").number).toBe("127/ST/FEB/UNIGA/I/2027");
    expect(byKey("011", "SK").number).toBe("11/011/SK/FEB/UNIGA/I/2027");
    expect(byKey("UNIGA", "MOU-TD").number).toBe("3/MOU-TD/UNIGA/I/2027");
  });

  it("writes sisipan numbers with the dot in the sequence slot", () => {
    const inserts = rows.filter((r) => r.insert).map((r) => r.number);
    expect(inserts).toEqual(["36.1/SK/UNIGA/I/2027", "11.2/011/SK/FEB/UNIGA/I/2027"]);
  });

  it("follows the month setting and covers every group", () => {
    const arabic = buildExamples(TEMPLATE_2027.replace("[ROMAN_MONTH]", "[MONTH]"), 2027, 3);
    expect(arabic[0].number).toBe("5/EKS/UNIGA/3/2027");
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
