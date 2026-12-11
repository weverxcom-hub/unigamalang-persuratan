import { describe, expect, it } from "vitest";
import {
  exampleNumbers,
  LETTER_TYPES_2027,
  letterTypeCodeCandidates,
  RETIRED_LETTER_TYPE_CODES,
  RETIRED_UNIT_CODES,
  TEMPLATE_2027,
  unitCodeCandidates,
  unitTemplate,
  UNITS_2027,
} from "@/lib/numbering-2027/catalog";
import { renderFormat, splitTemplate, validateNumberTemplate } from "@/lib/format";
import { UNIT_CODE_MAX, UNIT_CODE_PATTERN } from "@/lib/unit-code";

const codes = (list: { code: string }[]) => list.map((e) => e.code);
const layoutOf = (code: string) => UNITS_2027.find((u) => u.code === code)!.layout;
const render = (unitCode: string, letterTypeCode: string, sequence: number, base = TEMPLATE_2027) =>
  renderFormat(unitTemplate(base, layoutOf(unitCode)), { sequence, unitCode, letterTypeCode, month: 1, year: 2027 });

describe("2027 catalog (9 December decisions)", () => {
  it("has 39 units and 15 letter types with unique codes", () => {
    expect(UNITS_2027).toHaveLength(39);
    expect(LETTER_TYPES_2027).toHaveLength(15);
    expect(new Set(codes(UNITS_2027)).size).toBe(39);
    expect(new Set(codes(LETTER_TYPES_2027)).size).toBe(15);
  });

  it("gives every unit a code the unit API accepts", () => {
    for (const u of UNITS_2027) {
      expect(u.code).toMatch(UNIT_CODE_PATTERN);
      expect(u.code.length).toBeLessThanOrEqual(UNIT_CODE_MAX);
    }
  });

  it("gives every letter type a code the letter-type API accepts", () => {
    for (const t of LETTER_TYPES_2027) expect(t.code).toMatch(/^[A-Z0-9.-]{1,10}$/);
  });

  it("never lets a unit alias collide with a code or another alias", () => {
    const aliases = UNITS_2027.flatMap((e) => e.aliases);
    expect(new Set(aliases).size).toBe(aliases.length);
    for (const a of aliases) expect(codes(UNITS_2027)).not.toContain(a);
  });

  it("lets a letter-type alias equal a code only behind a name check", () => {
    const aliases = LETTER_TYPES_2027.flatMap((e) => e.aliases);
    expect(new Set(aliases).size).toBe(aliases.length);
    for (const a of aliases) {
      const owner = LETTER_TYPES_2027.find((t) => t.code === a);
      if (owner) expect(owner.nameMustMatch).toBeDefined();
    }
    // The alias owner must run first, so the old row is renamed before the
    // code is reused.
    const index = (code: string) => codes(LETTER_TYPES_2027).indexOf(code);
    expect(index("EKS")).toBeLessThan(index("SP"));
  });

  it("never retires a code the catalog uses", () => {
    for (const c of RETIRED_UNIT_CODES) expect(codes(UNITS_2027)).not.toContain(c);
    for (const c of RETIRED_LETTER_TYPE_CODES) expect(codes(LETTER_TYPES_2027)).not.toContain(c);
  });

  it("renders the agreed numbers", () => {
    expect(render("UNIGA", "EKS", 5)).toBe("5/EKS/UNIGA/I/2027");
    expect(render("UNIGA", "INT", 12)).toBe("12/INT/UNIGA/I/2027");
    expect(render("101", "ST", 3)).toBe("3/ST/101/UNIGA/I/2027");
    expect(render("111", "INT", 7)).toBe("7/INT/111/UNIGA/I/2027");
    expect(render("FEB", "ST", 127)).toBe("127/ST/FEB/UNIGA/I/2027");
    expect(render("011", "SK", 11)).toBe("11/011/SK/FEB/UNIGA/I/2027");
    expect(render("019", "ST", 4)).toBe("4/019/ST/FEB/UNIGA/I/2027");
    expect(render("YAS", "SK", 17)).toBe("17/SK/YAS/I/2027");
    expect(render("UNIGA", "MOU-TD", 5)).toBe("5/MOU-TD/UNIGA/I/2027");
    expect(render("FEB", "PKS-TD", 2)).toBe("2/PKS-TD/FEB/UNIGA/I/2027");
  });

  it("follows the chosen base template, e.g. Arabic months", () => {
    const base = "[SEQ]/[TYPE_CODE]/[UNIT_CODE]/[MONTH]/[YEAR]";
    expect(render("101", "ST", 3, base)).toBe("3/ST/101/UNIGA/1/2027");
    expect(render("021", "SK", 7, base)).toBe("7/021/SK/FTI/UNIGA/1/2027");
  });

  it("derives templates that stay valid and keep the sisipan split working", () => {
    for (const u of UNITS_2027) expect(validateNumberTemplate(unitTemplate(TEMPLATE_2027, u.layout))).toBeNull();
    const split = splitTemplate(unitTemplate(TEMPLATE_2027, layoutOf("011")), {
      unitCode: "011",
      letterTypeCode: "SK",
      month: 1,
      year: 2027,
    });
    expect(`11.2${split.suffix}`).toBe("11.2/011/SK/FEB/UNIGA/I/2027");
  });

  it("maps old letter-type codes", () => {
    expect(letterTypeCodeCandidates("SE")).toEqual(["SE", "EDAR"]);
    expect(letterTypeCodeCandidates("SK")).toEqual(["SK"]);
    expect(letterTypeCodeCandidates("SKT")).toEqual(["SKT", "SKET", "KET"]);
    expect(letterTypeCodeCandidates("XYZ")).toEqual(["XYZ"]);
  });

  it("resolves old unit codes to their new code", () => {
    expect(unitCodeCandidates("FE")).toEqual(["FE", "FEB"]);
    expect(unitCodeCandidates("UNIGA.FEB")).toEqual(["UNIGA.FEB", "FEB"]);
    expect(unitCodeCandidates("UNIGA.WR1")).toEqual(["UNIGA.WR1", "101"]);
    expect(unitCodeCandidates("UNIGA.FEB.AK")).toEqual(["UNIGA.FEB.AK", "011"]);
    expect(unitCodeCandidates("UNIGA")).toEqual(["UNIGA"]);
  });

  it("renders example numbers for the rule page", () => {
    expect(exampleNumbers(TEMPLATE_2027, 2027)).toEqual([
      "5/EKS/UNIGA/I/2027",
      "3/ST/101/UNIGA/I/2027",
      "127/ST/FEB/UNIGA/I/2027",
      "11/011/SK/FEB/UNIGA/I/2027",
    ]);
  });
});
