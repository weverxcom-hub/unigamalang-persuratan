import { describe, expect, it } from "vitest";
import { executePlan, type ApplyOps } from "@/lib/numbering-2027/apply";
import { TEMPLATE_2027 } from "@/lib/numbering-2027/catalog";
import { planApply, type ExistingRow } from "@/lib/numbering-2027/plan";

const LEGACY = "[NO]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]";

// In-memory stand-in for the database, so the real planner and executor run
// together: plan -> execute -> plan again.
function memoryStore(units: ExistingRow[], letterTypes: ExistingRow[]) {
  let n = 0;
  const calls: string[] = [];
  const ops: ApplyOps = {
    async createUnit(d) {
      calls.push(`createUnit ${d.code}`);
      units.push({ id: `new-${++n}`, deletedAt: null, ...d });
    },
    async updateUnit(id, d) {
      calls.push(`updateUnit ${d.code}`);
      Object.assign(units.find((u) => u.id === id)!, d, { deletedAt: null });
    },
    async createLetterType(d) {
      calls.push(`createLetterType ${d.code}`);
      letterTypes.push({ id: `new-${++n}`, deletedAt: null, ...d });
    },
    async updateLetterType(id, d) {
      calls.push(`updateLetterType ${d.code}`);
      Object.assign(letterTypes.find((t) => t.id === id)!, d, { deletedAt: null });
    },
    async retireUnit(id, code) {
      calls.push(`retireUnit ${code ?? id}`);
      Object.assign(units.find((u) => u.id === id)!, { deletedAt: new Date() }, code ? { code } : {});
    },
    async retireLetterType(id, code) {
      calls.push(`retireLetterType ${code ?? id}`);
      const row = letterTypes.find((t) => t.id === id)!;
      // Same unique-code rule as the database, deactivated rows included.
      if (code && letterTypes.some((t) => t.id !== id && t.code === code)) throw new Error(`duplicate ${code}`);
      Object.assign(row, { deletedAt: new Date() }, code ? { code } : {});
    },
  };
  return { ops, calls };
}

const seedLike = () => ({
  units: [
    { id: "u1", code: "UNIGA", name: "Rektorat Universitas Gajayana", deletedAt: null, formatTemplate: LEGACY },
    { id: "u2", code: "YAS", name: "Yayasan Gajayana Malang", deletedAt: null, formatTemplate: LEGACY },
    { id: "u3", code: "FEB", name: "FEB", deletedAt: new Date("2026-01-01"), formatTemplate: LEGACY },
    { id: "u4", code: "FH", name: "Fakultas Hukum", deletedAt: null, formatTemplate: LEGACY },
  ] as ExistingRow[],
  letterTypes: [
    { id: "t1", code: "SK", name: "Surat Keputusan", deletedAt: null },
    { id: "t2", code: "EDAR", name: "Surat Edaran", deletedAt: null },
    { id: "t3", code: "SP", name: "Surat Pengantar", deletedAt: null },
    { id: "t4", code: "UND", name: "Surat Undangan", deletedAt: null },
  ] as ExistingRow[],
});

describe("executePlan", () => {
  it("applies the plan and counts what it did", async () => {
    const db = seedLike();
    const { ops } = memoryStore(db.units, db.letterTypes);
    const summary = await executePlan(planApply({ ...db, template: TEMPLATE_2027 }), ops);
    expect(summary).toEqual({
      unitsCreated: 36,
      unitsUpdated: 3,
      letterTypesCreated: 11,
      letterTypesUpdated: 2,
      unitsRetired: 0,
      letterTypesRetired: 1,
    });
    expect(db.units.find((u) => u.id === "u1")).toMatchObject({
      code: "UNIGA",
      name: "Rektorat Universitas Gajayana",
      formatTemplate: TEMPLATE_2027,
    });
    expect(db.units.find((u) => u.id === "u3")).toMatchObject({
      code: "FEB",
      deletedAt: null,
      formatTemplate: "[SEQ]/[TYPE_CODE]/[UNIT_CODE]/UNIGA/[ROMAN_MONTH]/[YEAR]",
    });
    expect(db.letterTypes.find((t) => t.id === "t2")).toMatchObject({ code: "SE", name: "Surat Edaran" });
    expect(db.letterTypes.find((t) => t.id === "t3")).toMatchObject({ code: "EKS" });
    expect(db.letterTypes.filter((t) => t.code === "SP")).toHaveLength(1);
    expect(db.letterTypes.find((t) => t.id === "t4")!.deletedAt).not.toBeNull();
  });

  it("never touches a row outside the catalog", async () => {
    const db = seedLike();
    const { ops } = memoryStore(db.units, db.letterTypes);
    await executePlan(planApply({ ...db, template: TEMPLATE_2027 }), ops);
    expect(db.units.find((u) => u.id === "u4")).toEqual({
      id: "u4",
      code: "FH",
      name: "Fakultas Hukum",
      deletedAt: null,
      formatTemplate: LEGACY,
    });
  });

  it("changes nothing when applied a second time", async () => {
    const db = seedLike();
    const first = memoryStore(db.units, db.letterTypes);
    await executePlan(planApply({ ...db, template: TEMPLATE_2027 }), first.ops);
    const second = memoryStore(db.units, db.letterTypes);
    const summary = await executePlan(planApply({ ...db, template: TEMPLATE_2027 }), second.ops);
    expect(second.calls).toEqual([]);
    expect(summary).toEqual({
      unitsCreated: 0,
      unitsUpdated: 0,
      letterTypesCreated: 0,
      letterTypesUpdated: 0,
      unitsRetired: 0,
      letterTypesRetired: 0,
    });
  });
});
