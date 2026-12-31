import { describe, expect, it, vi } from "vitest";
import { TEMPLATE_2027, unitTemplate } from "@/lib/numbering-2027/catalog";
import { checkInsertNumber } from "@/lib/insert-number";
import { canDelete, deleteDecision } from "@/lib/archive-delete";
import { withConnectTimeout } from "@/lib/db-url";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
import { allocateNextNumber } from "@/lib/numbering";

const FEB = unitTemplate(TEMPLATE_2027, { kind: "unit" }); // [SEQ]/[TYPE_CODE]/[UNIT_CODE]/UNIGA/[ROMAN_MONTH]/[YEAR]
const PRODI = unitTemplate(TEMPLATE_2027, { kind: "prodi", faculty: "FEB" });
const base = { template: FEB, unitCode: "FEB", signer: "UNIT" as const, letterTypeCode: "EKS", month: 1, year: 2027, lastIssued: 30 };

describe("checkInsertNumber (T1)", () => {
  it("accepts 36.1-style and emergency 24.A sisipan after an issued number", () => {
    expect(checkInsertNumber({ ...base, number: "24.1/EKS/FEB/UNIGA/I/2027" })).toMatchObject({ ok: true, base: 24 });
    expect(checkInsertNumber({ ...base, number: "24.A/EKS/FEB/UNIGA/I/2027" })).toMatchObject({ ok: true, base: 24 });
    expect(checkInsertNumber({ ...base, number: " 30.2/EKS/FEB/UNIGA/I/2027 " }).ok).toBe(true);
  });

  it("rejects a plain integer that would collide with a future automatic number", () => {
    const r = checkInsertNumber({ ...base, number: "37/EKS/FEB/UNIGA/I/2027" });
    expect(r.ok).toBe(false);
  });

  it("rejects a base number that has not been issued yet", () => {
    const r = checkInsertNumber({ ...base, number: "31.1/EKS/FEB/UNIGA/I/2027" });
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.error).toContain("1 sampai 30");
  });

  it("rejects when nothing has been issued this year", () => {
    expect(checkInsertNumber({ ...base, lastIssued: 0, number: "1.1/EKS/FEB/UNIGA/I/2027" }).ok).toBe(false);
  });

  it("rejects another unit's, another type's or another month's number", () => {
    expect(checkInsertNumber({ ...base, number: "12.1/SK/UNIGA/I/2027" }).ok).toBe(false);
    expect(checkInsertNumber({ ...base, number: "12.1/ST/FEB/UNIGA/I/2027" }).ok).toBe(false);
    expect(checkInsertNumber({ ...base, number: "12.1/EKS/FEB/UNIGA/II/2027" }).ok).toBe(false);
    expect(checkInsertNumber({ ...base, number: "12.1/EKS/FEB/UNIGA/I/2026" }).ok).toBe(false);
  });

  it("follows the signer suffix and the prodi layout", () => {
    const bau = { ...base, template: FEB, unitCode: "111", signer: "REKTOR" as const };
    expect(checkInsertNumber({ ...bau, number: "13.1/EKS/111.0/UNIGA/I/2027" }).ok).toBe(true);
    expect(checkInsertNumber({ ...bau, number: "13.1/EKS/111/UNIGA/I/2027" }).ok).toBe(false);
    const prodi = { ...base, template: PRODI, unitCode: "012", letterTypeCode: "ST" };
    expect(checkInsertNumber({ ...prodi, number: "7.1/012/ST/FEB/UNIGA/I/2027" }).ok).toBe(true);
    expect(checkInsertNumber({ ...prodi, number: "7.1/ST/012/FEB/UNIGA/I/2027" }).ok).toBe(false);
  });
});

describe("deleteDecision (T2, T7)", () => {
  const unit = "u-feb";
  const admin = { role: "ADMIN_UNIT" as const, userId: "a", unitId: unit };
  const staff = { role: "USER" as const, userId: "s", unitId: unit };
  const superAdmin = { role: "SUPER_ADMIN" as const, userId: "x", unitId: null };
  const out = (status: string) => ({ status, direction: "OUTGOING", unitId: unit, createdById: "s" });
  const inc = (status: string) => ({ status, direction: "INCOMING", unitId: unit, createdById: "a" });

  it("admin unit cannot delete an issued or numbered outgoing letter", () => {
    expect(deleteDecision(admin, out("ISSUED"))).toMatchObject({ ok: false, status: 409 });
    expect(deleteDecision(admin, out("VOID"))).toMatchObject({ ok: false, status: 409 });
    const numbered = deleteDecision(admin, out("PENDING_PROOF"));
    expect(numbered).toMatchObject({ ok: false, status: 409 });
    if (!numbered.ok) expect(numbered.error).toContain("VOID");
    expect(canDelete(admin, out("OVERDUE"))).toBe(false);
  });

  it("admin unit can delete drafts and incoming letters of the own unit only", () => {
    expect(canDelete(admin, out("PENDING"))).toBe(true);
    expect(canDelete(admin, inc("ISSUED"))).toBe(true);
    expect(deleteDecision(admin, { ...inc("ISSUED"), unitId: "other" })).toMatchObject({ ok: false, status: 403 });
  });

  it("staff can only delete own drafts, not numbered letters", () => {
    expect(canDelete(staff, out("PENDING"))).toBe(true);
    expect(canDelete(staff, out("PENDING_PROOF"))).toBe(false);
    expect(canDelete(staff, { ...out("PENDING"), createdById: "someone-else" })).toBe(false);
  });

  it("super admin can delete anything", () => {
    expect(canDelete(superAdmin, out("ISSUED"))).toBe(true);
  });
});

describe("withConnectTimeout (T6)", () => {
  it("adds connect_timeout=15 once and keeps an explicit value", () => {
    expect(withConnectTimeout("postgresql://u:p@h/db?sslmode=require&pgbouncer=true")).toBe(
      "postgresql://u:p@h/db?sslmode=require&pgbouncer=true&connect_timeout=15"
    );
    expect(withConnectTimeout("postgresql://u:p@h/db")).toBe("postgresql://u:p@h/db?connect_timeout=15");
    expect(withConnectTimeout("postgresql://u:p@h/db?connect_timeout=30")).toBe("postgresql://u:p@h/db?connect_timeout=30");
    expect(withConnectTimeout(undefined)).toBeUndefined();
  });
});

describe("allocateNextNumber skips numbers already taken (T1)", () => {
  function fakeTx(taken: string[]) {
    let last = 36;
    return {
      unit: { findUnique: async () => ({ id: "u", code: "FEB", formatTemplate: FEB, deletedAt: null }) },
      letterType: { findUnique: async () => ({ id: "t", code: "EKS", deletedAt: null }) },
      numberingSequence: {
        upsert: async () => ({ last: ++last }),
        update: async () => ({ last: ++last }),
      },
      archive: {
        findUnique: async ({ where }: { where: { number: string } }) => (taken.includes(where.number) ? { id: "x" } : null),
      },
    };
  }

  it("jumps over a manual number that occupies the next automatic number", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-04T03:00:00Z"));
    const tx = fakeTx(["37/EKS/FEB/UNIGA/I/2027", "38/EKS/FEB/UNIGA/I/2027"]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = await allocateNextNumber("u", "t", tx as any);
    expect(r.number).toBe("39/EKS/FEB/UNIGA/I/2027");
    expect(r.sequenceNumber).toBe(39);
    vi.useRealTimers();
  });

  it("issues the next number normally when nothing is taken", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-31T17:00:00Z")); // 1 Jan 2027 00:00 WIB
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = await allocateNextNumber("u", "t", fakeTx([]) as any);
    expect(r.number).toBe("37/EKS/FEB/UNIGA/I/2027");
    vi.useRealTimers();
  });
});
