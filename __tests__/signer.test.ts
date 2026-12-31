import { describe, expect, it } from "vitest";
import { renderFormat } from "@/lib/format";
import { TEMPLATE_2027, UNITS_2027, unitTemplate } from "@/lib/numbering-2027/catalog";
import {
  signerOptions,
  signerUnitCode,
  unitAcceptsSigner,
  validateRektorUnitType,
  validateSigner,
} from "@/lib/signer";

function unit2027(code: string) {
  const entry = UNITS_2027.find((u) => u.code === code);
  if (!entry) throw new Error(`no unit ${code}`);
  return { code, formatTemplate: unitTemplate(TEMPLATE_2027, entry.layout) };
}

const ctx = { sequence: 4, letterTypeCode: "EKS", month: 1, year: 2027 };

describe("aturan titik penandatangan", () => {
  it("prints the suffix after the unit code", () => {
    const bau = unit2027("111");
    expect(renderFormat(bau.formatTemplate, { ...ctx, unitCode: signerUnitCode("111", "UNIT") })).toBe(
      "4/EKS/111/UNIGA/I/2027"
    );
    expect(renderFormat(bau.formatTemplate, { ...ctx, unitCode: signerUnitCode("111", "REKTOR") })).toBe(
      "4/EKS/111.0/UNIGA/I/2027"
    );
    expect(renderFormat(bau.formatTemplate, { ...ctx, unitCode: signerUnitCode("111", "WR1") })).toBe(
      "4/EKS/111.1/UNIGA/I/2027"
    );
    expect(renderFormat(bau.formatTemplate, { ...ctx, unitCode: signerUnitCode("111", "WR2") })).toBe(
      "4/EKS/111.2/UNIGA/I/2027"
    );
  });

  it("is offered to ordinary units and faculties under the 2027 layout", () => {
    expect(signerOptions(unit2027("111"))).toEqual(["UNIT", "REKTOR", "WR1", "WR2"]);
    expect(signerOptions(unit2027("FEB"))).toEqual(["UNIT", "REKTOR", "WR1", "WR2"]);
    expect(signerOptions(unit2027("201"))).toEqual(["UNIT", "REKTOR", "WR1", "WR2"]);
  });

  it("is not offered to the Rektor, Yayasan or a prodi", () => {
    expect(signerOptions(unit2027("UNIGA"))).toEqual(["UNIT"]);
    expect(signerOptions(unit2027("YAS"))).toEqual(["UNIT"]);
    expect(signerOptions(unit2027("011"))).toEqual(["UNIT"]);
  });

  it("is not offered before the 2027 rule is applied", () => {
    const old = { code: "UNIGA.BAU", formatTemplate: "[NO]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]" };
    expect(unitAcceptsSigner(old)).toBe(false);
    expect(signerOptions(old)).toEqual(["UNIT"]);
    expect(validateSigner(old, "EKS", "REKTOR")).toMatch(/aturan penomoran 2027/);
  });

  it("drops a Warek's own suffix from that Warek's office", () => {
    expect(signerOptions(unit2027("101"))).toEqual(["UNIT", "REKTOR", "WR2"]);
    expect(signerOptions(unit2027("102"))).toEqual(["UNIT", "REKTOR", "WR1"]);
    expect(validateSigner(unit2027("101"), "ST", "WR1")).toMatch(/tanpa titik/);
    expect(validateSigner(unit2027("101"), "ST", "REKTOR")).toBeNull();
  });

  it("sends SK, SE, MOU and PKS signed by the Rektor to the UNIGA code", () => {
    const bau = unit2027("111");
    for (const code of ["SK", "SE", "MOU-TD", "MOU-KK", "PKS-TD", "PKS-KK", "PKS-MT"]) {
      expect(validateSigner(bau, code, "REKTOR")).toMatch(/unit UNIGA/);
    }
    // Signed by a Warek (also "a.n. Rektor"), the Warek's suffix is used.
    expect(validateSigner(bau, "SK", "WR2")).toBeNull();
    expect(validateSigner(bau, "PKS-MT", "WR2")).toBeNull();
    expect(validateSigner(bau, "EKS", "REKTOR")).toBeNull();
    expect(validateSigner(bau, "SKT", "UNIT")).toBeNull();
  });
});

describe("validateRektorUnitType (audit 31-12-2026, A2)", () => {
  const rektor = unit2027("UNIGA");

  it("lets the Rektor's unit number SK, SE, MOU and PKS", () => {
    for (const code of ["SK", "SE", "MOU-TD", "MOU-KK", "PKS-TD", "PKS-KK", "PKS-MT"]) {
      expect(validateRektorUnitType(rektor, code), code).toBeNull();
    }
  });

  it("refuses every other type and points to 111.0", () => {
    for (const code of ["INT", "EKS", "ST", "SKT", "SKU", "SP", "SPG", "BA"]) {
      expect(validateRektorUnitType(rektor, code), code).toMatch(/111\.0/);
    }
  });

  it("does not touch other units, Yayasan, or a pre-2027 template", () => {
    for (const unit of ["111", "101", "FEB", "011", "YAS"]) {
      expect(validateRektorUnitType(unit2027(unit), "INT"), unit).toBeNull();
    }
    expect(
      validateRektorUnitType({ code: "UNIGA", formatTemplate: "[NO]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]" }, "INT")
    ).toBeNull();
  });
});
