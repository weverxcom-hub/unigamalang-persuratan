// Integration test: many people asking for a number in the same second must
// get distinct, gap-free numbers. Needs a real, disposable Postgres with the
// migrations applied; skipped unless TEST_DATABASE_URL is set.
//
//   TEST_DATABASE_URL=postgresql://... npx vitest run __tests__/numbering-concurrency.test.ts
//
// NEVER point this at production or the demo database: it creates rows.
// Each simulated request gets its own PrismaClient with one connection,
// like separate Vercel function instances behind the pgbouncer pooler.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allocateNextNumber } from "@/lib/numbering";

const url = process.env.TEST_DATABASE_URL;
const PARALLEL = 50;

function withConnectionLimit(u: string): string {
  return u + (u.includes("?") ? "&" : "?") + "connection_limit=1";
}

describe.skipIf(!url)("allocateNextNumber under concurrency", () => {
  const admin = new PrismaClient({ datasourceUrl: url });
  const instances = Array.from(
    { length: PARALLEL },
    () => new PrismaClient({ datasourceUrl: withConnectionLimit(url ?? "") }),
  );
  const tag = `T${Date.now().toString(36).toUpperCase()}`;
  let unitId = "";
  let letterTypeId = "";
  let userId = "";

  beforeAll(async () => {
    const unit = await admin.unit.create({
      data: {
        code: `${tag}.U`,
        name: "Unit uji serentak",
        formatTemplate: "[SEQ]/[UNIT_CODE]/[TYPE_CODE]/[ROMAN_MONTH]/[YEAR]",
      },
    });
    const type = await admin.letterType.create({ data: { code: `${tag}.J`, name: "Jenis uji" } });
    const user = await admin.user.create({
      data: { email: `${tag.toLowerCase()}@uji.invalid`, name: "Uji", passwordHash: "x", unitId: unit.id },
    });
    unitId = unit.id;
    letterTypeId = type.id;
    userId = user.id;
  });

  afterAll(async () => {
    await Promise.all([admin, ...instances].map((c) => c.$disconnect()));
  });

  // Mirrors POST /api/archives: allocate + create the archive in one transaction.
  const issue = (client: PrismaClient, i: number) =>
    client.$transaction(async (tx) => {
      const n = await allocateNextNumber(unitId, letterTypeId, tx);
      await tx.archive.create({
        data: {
          number: n.number,
          subject: `Uji serentak ${i}`,
          recipient: "Uji",
          unitId,
          unitCode: n.unitCode,
          letterTypeId,
          letterTypeCode: n.letterTypeCode,
          sequenceNumber: n.sequenceNumber,
          createdById: userId,
        },
      });
      return n.sequenceNumber;
    });

  it("first wave on a brand-new counter: 1..N, no duplicates, no errors", async () => {
    const results = await Promise.allSettled(instances.map((c, i) => issue(c, i)));
    const failed = results.filter((r) => r.status === "rejected");
    expect(failed.map((r) => String((r as PromiseRejectedResult).reason))).toEqual([]);
    const seqs = results.map((r) => (r as PromiseFulfilledResult<number>).value).sort((a, b) => a - b);
    expect(seqs).toEqual(Array.from({ length: PARALLEL }, (_, i) => i + 1));
  });

  it("second wave on an existing counter continues without gaps", async () => {
    const results = await Promise.allSettled(instances.map((c, i) => issue(c, PARALLEL + i)));
    const failed = results.filter((r) => r.status === "rejected");
    expect(failed.map((r) => String((r as PromiseRejectedResult).reason))).toEqual([]);
    const seqs = results.map((r) => (r as PromiseFulfilledResult<number>).value).sort((a, b) => a - b);
    expect(seqs).toEqual(Array.from({ length: PARALLEL }, (_, i) => PARALLEL + i + 1));

    const rows = await admin.archive.findMany({ where: { unitId }, select: { number: true } });
    expect(rows).toHaveLength(2 * PARALLEL);
    expect(new Set(rows.map((r) => r.number)).size).toBe(2 * PARALLEL);
    const counter = await admin.numberingSequence.findFirst({ where: { unitId, letterTypeId } });
    expect(counter?.last).toBe(2 * PARALLEL);
  });
});
