import { describe, expect, it } from "vitest";
import { TEMPLATE_2027 } from "@/lib/numbering-2027/catalog";
import { planApply, type ExistingRow } from "@/lib/numbering-2027/plan";

const LEGACY = "[NO]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]";
const UNIT_TEMPLATE = "[SEQ]/[TYPE_CODE]/[UNIT_CODE]/UNIGA/[ROMAN_MONTH]/[YEAR]";
const unit = (id: string, code: string, name: string, extra: Partial<ExistingRow> = {}): ExistingRow => ({
  id,
  code,
  name,
  deletedAt: null,
  formatTemplate: LEGACY,
  ...extra,
});
const type = (id: string, code: string, name: string, extra: Partial<ExistingRow> = {}): ExistingRow => ({
  id,
  code,
  name,
  deletedAt: null,
  ...extra,
});
const plan = (units: ExistingRow[], letterTypes: ExistingRow[]) =>
  planApply({ units, letterTypes, template: TEMPLATE_2027 });
const step = <T extends { code: string }>(steps: T[], code: string) => steps.find((s) => s.code === code)!;

describe("planApply", () => {
  it("creates everything on an empty database", () => {
    const p = plan([], []);
    expect(p.units.filter((s) => s.action === "create")).toHaveLength(39);
    expect(p.letterTypes.filter((s) => s.action === "create")).toHaveLength(15);
    expect(p.untouchedUnits).toEqual([]);
    expect(p.retiredUnits).toEqual([]);
    expect(p.template).toBe(TEMPLATE_2027);
  });

  it("gives each unit the template of its layout", () => {
    const p = plan([], []);
    expect(step(p.units, "UNIGA").formatTemplate).toBe(TEMPLATE_2027);
    expect(step(p.units, "YAS").formatTemplate).toBe(TEMPLATE_2027);
    expect(step(p.units, "101").formatTemplate).toBe(UNIT_TEMPLATE);
    expect(step(p.units, "011").formatTemplate).toBe(
      "[SEQ]/[UNIT_CODE]/[TYPE_CODE]/FEB/UNIGA/[ROMAN_MONTH]/[YEAR]"
    );
  });

  it("updates the template of an exact match and keeps its name", () => {
    const p = plan([unit("u1", "UNIGA", "Rektorat Universitas Gajayana")], []);
    expect(step(p.units, "UNIGA")).toEqual({
      action: "update",
      code: "UNIGA",
      name: "Rektorat Universitas Gajayana",
      formatTemplate: TEMPLATE_2027,
      id: "u1",
    });
  });

  it("maps today's production codes", () => {
    const p = plan(
      [unit("u2", "FE", "Fakultas Ekonomi")],
      [
        type("t1", "SK", "Surat Keputusan"),
        type("t2", "SP", "Surat Pengantar"),
        type("t3", "UND", "Surat Undangan"),
        type("t4", "EDAR", "Surat Edaran"),
        type("t5", "UMUM", "Umum"),
      ]
    );
    expect(step(p.units, "FEB")).toMatchObject({ action: "update", id: "u2", fromCode: "FE" });
    expect(step(p.letterTypes, "EKS")).toMatchObject({ action: "update", id: "t2", fromCode: "SP" });
    expect(step(p.letterTypes, "SP")).toMatchObject({ action: "create", name: "Surat Pernyataan" });
    expect(step(p.letterTypes, "SE")).toMatchObject({ action: "update", id: "t4", fromCode: "EDAR" });
    expect(p.retiredLetterTypes).toEqual([
      { id: "t3", code: "UND", name: "Surat Undangan" },
      { id: "t5", code: "UMUM", name: "Umum" },
    ]);
    expect(p.untouchedLetterTypes).toEqual([]);
  });

  it("moves the first 2027 catalog onto the new codes (demo database)", () => {
    const p = plan(
      [
        unit("u1", "UNIGA.WR1", "Wakil Rektor I", { formatTemplate: TEMPLATE_2027 }),
        unit("u2", "UNIGA.FEB.AK", "Program Studi Akuntansi"),
        unit("u3", "UNIGA.P2K2", "P2K2"),
        unit("u4", "UNIGA.JPC", "JPC"),
        unit("u5", "UNIGA.PUBL", "Publikasi"),
      ],
      [
        type("t1", "SP", "Surat Pengantar"),
        type("t2", "SPN", "Surat Pernyataan"),
        type("t3", "ND", "Nota Dinas"),
        type("t4", "PER", "Peraturan Rektor"),
        type("t5", "SKET", "Surat Keterangan"),
      ]
    );
    expect(step(p.units, "101")).toMatchObject({ id: "u1", fromCode: "UNIGA.WR1" });
    expect(step(p.units, "011")).toMatchObject({ id: "u2", fromCode: "UNIGA.FEB.AK" });
    expect(step(p.units, "204")).toMatchObject({ id: "u3", fromCode: "UNIGA.P2K2" });
    expect(p.retiredUnits.map((u) => u.code)).toEqual(["UNIGA.JPC", "UNIGA.PUBL"]);
    expect(step(p.letterTypes, "EKS")).toMatchObject({ id: "t1", fromCode: "SP" });
    expect(step(p.letterTypes, "SP")).toMatchObject({ id: "t2", fromCode: "SPN" });
    expect(step(p.letterTypes, "INT")).toMatchObject({ id: "t3", fromCode: "ND" });
    expect(step(p.letterTypes, "SKT")).toMatchObject({ id: "t5", fromCode: "SKET" });
    expect(p.retiredLetterTypes).toEqual([{ id: "t4", code: "PER", name: "Peraturan Rektor" }]);
  });

  it("keeps an SP row that already means Surat Pernyataan", () => {
    const p = plan([], [type("t1", "SP", "Surat Pernyataan")]);
    expect(step(p.letterTypes, "SP")).toMatchObject({ action: "unchanged", id: "t1" });
    expect(step(p.letterTypes, "EKS").action).toBe("create");
  });

  it("moves an old SP out of the way when EKS already exists", () => {
    const p = plan([], [type("t1", "EKS", "Surat Keluar"), type("t2", "SP", "Surat Pengantar")]);
    expect(step(p.letterTypes, "EKS")).toMatchObject({ action: "unchanged", id: "t1" });
    expect(step(p.letterTypes, "SP").action).toBe("create");
    expect(p.retiredLetterTypes).toEqual([{ id: "t2", code: "SP", name: "Surat Pengantar", newCode: "SP-LAMA" }]);
  });

  it("leaves rows outside the catalog untouched and lists them", () => {
    const p = plan([unit("u4", "FH", "Fakultas Hukum")], [type("t3", "XYZ", "Jenis unit")]);
    expect(p.untouchedUnits).toEqual([{ id: "u4", code: "FH", name: "Fakultas Hukum" }]);
    expect(p.untouchedLetterTypes).toEqual([{ id: "t3", code: "XYZ", name: "Jenis unit" }]);
    expect(p.units.some((s) => s.id === "u4")).toBe(false);
  });

  it("prefers the exact code over an alias and leaves the alias row alone", () => {
    const p = plan([unit("u5", "FE", "FE lama"), unit("u6", "FEB", "FEB baru")], []);
    expect(step(p.units, "FEB").id).toBe("u6");
    expect(p.untouchedUnits).toEqual([{ id: "u5", code: "FE", name: "FE lama" }]);
  });

  it("reactivates a deactivated row that holds a target code", () => {
    const p = plan([unit("u7", "101", "WR I", { deletedAt: new Date("2026-01-01"), formatTemplate: UNIT_TEMPLATE })], []);
    expect(step(p.units, "101")).toMatchObject({ action: "update", id: "u7", reactivate: true });
  });

  it("does not list or retire deactivated unmatched rows", () => {
    const p = plan(
      [unit("u8", "FH", "Fakultas Hukum", { deletedAt: new Date("2026-01-01") })],
      [type("t9", "PER", "Peraturan", { deletedAt: new Date("2026-01-01") })]
    );
    expect(p.untouchedUnits).toEqual([]);
    expect(p.retiredLetterTypes).toEqual([]);
  });

  it("reports unchanged when the database already matches", () => {
    const p = plan(
      [unit("u9", "111", "BAU", { formatTemplate: UNIT_TEMPLATE })],
      [type("t4", "SK", "Surat Keputusan")]
    );
    expect(step(p.units, "111")).toMatchObject({ action: "unchanged", id: "u9" });
    expect(step(p.letterTypes, "SK")).toMatchObject({ action: "unchanged", id: "t4" });
  });
});

describe("production data as of 11 Dec 2026", () => {
  it("retires the pre-merger faculties and folds KET into SKT", () => {
    const plan = planApply({
      units: [
        unit("u1", "UNIGA", "Rektorat Universitas Gajayana"),
        unit("u2", "FIK", "Fakultas Ilmu Komputer"),
        unit("u3", "FS", "Fakultas Sastra"),
        unit("u4", "FT", "Fakultas Teknik"),
        unit("u5", "BP3M", "BP3M Universitas Gajayana"),
      ],
      letterTypes: [type("t1", "KET", "Surat Keterangan")],
      template: TEMPLATE_2027,
    });
    expect(plan.retiredUnits.map((r) => r.code).sort()).toEqual(["FIK", "FS", "FT"]);
    expect(plan.untouchedUnits).toEqual([]);
    expect(plan.units.find((s) => s.code === "122")).toMatchObject({ action: "update", fromCode: "BP3M", id: "u5" });
    expect(plan.letterTypes.find((s) => s.code === "SKT")).toMatchObject({ action: "update", fromCode: "KET", id: "t1" });
    expect(plan.untouchedLetterTypes).toEqual([]);
  });
});
