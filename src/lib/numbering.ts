import { prisma } from "./prisma";
import { renderFormat } from "./format";
import { getJakartaParts } from "./timezone";
import type { Prisma } from "@prisma/client";
import { signerUnitCode, unitAcceptsSigner, type Signer } from "./signer";

/** How many already-taken numbers allocateNextNumber skips before giving up. */
export const MAX_SKIPPED_NUMBERS = 50;

export interface GeneratedNumber {
  number: string;
  sequenceNumber: number;
  year: number;
  month: number;
  unitCode: string;
  letterTypeCode: string;
  unitFormatTemplate: string;
}

/**
 * Allocate the next sequence number for `(unitId, letterTypeId, year)`
 * atomically.
 *
 *   - Each (unit × jenis surat) pair has its own counter, reset every
 *     1 January. SK, ST, UND, etc. each run independently so the institution
 *     can match how their physical numbering books work.
 *   - Uses `upsert` + `increment` inside a Prisma transaction so concurrent
 *     calls never produce duplicate numbers.
 *   - The final string is rendered through the unit's `formatTemplate`.
 *
 * Pass an optional transactional client when this is called from inside an
 * existing `prisma.$transaction(async tx => ...)` block; otherwise a new
 * transaction is opened automatically.
 */
export async function allocateNextNumber(
  unitId: string,
  letterTypeId: string,
  tx?: Prisma.TransactionClient,
  // Printed as a suffix on the unit code (111.0); same counter. Callers
  // validate it with validateSigner() first.
  signer: Signer = "UNIT"
): Promise<GeneratedNumber> {
  const client = tx ?? prisma;
  const run = async (c: Prisma.TransactionClient) => {
    const [unit, letterType] = await Promise.all([
      c.unit.findUnique({ where: { id: unitId } }),
      c.letterType.findUnique({ where: { id: letterTypeId } }),
    ]);
    if (!unit || unit.deletedAt) throw new Error("Unit tidak ditemukan atau telah dinonaktifkan");
    if (!letterType || letterType.deletedAt)
      throw new Error("Jenis surat tidak ditemukan atau telah dinonaktifkan");
    // A draft saved with a signer may be approved after the unit's template
    // changed; never print "UNIGA.BAU.0" under an old template.
    if (signer !== "UNIT" && !unitAcceptsSigner(unit))
      throw new Error("Pilihan penandatangan tidak berlaku untuk format nomor unit ini");

    // Computed in Asia/Jakarta, not server-local/UTC (audit B3): a letter
    // created between 00:00–06:59 WIB would otherwise render the previous
    // UTC day's month, and on 1 January the counter would keep incrementing
    // the prior year's sequence instead of resetting to 001.
    const { year, month } = getJakartaParts();

    const render = (sequence: number) =>
      renderFormat(unit.formatTemplate, {
        sequence,
        unitCode: signerUnitCode(unit.code, signer),
        letterTypeCode: letterType.code,
        month,
        year,
      });

    // Atomic increment: either create (last=1) or bump existing row by 1.
    let seq = await c.numberingSequence.upsert({
      where: { unitId_letterTypeId_year: { unitId, letterTypeId, year } },
      create: { unitId, letterTypeId, year, last: 1 },
      update: { last: { increment: 1 } },
    });
    let number = render(seq.last);

    // A manual number (sisipan typed as a plain integer, an incoming letter
    // that happens to use our format) may already occupy the next automatic
    // number. Creating it would hit the unique index, roll the whole
    // transaction back — counter included — and every later attempt would
    // land on the same number: the counter would be stuck for good (audit
    // 19-12-2026, T1). Skip numbers that are already taken instead.
    for (let skipped = 0; await c.archive.findUnique({ where: { number }, select: { id: true } }); skipped++) {
      if (skipped >= MAX_SKIPPED_NUMBERS) {
        throw new Error("Terlalu banyak nomor berikutnya sudah terpakai. Hubungi Super Admin (menu Atur No.).");
      }
      console.warn(`[numbering] ${number} already used by another archive — skipping`);
      seq = await c.numberingSequence.update({
        where: { unitId_letterTypeId_year: { unitId, letterTypeId, year } },
        data: { last: { increment: 1 } },
      });
      number = render(seq.last);
    }
    const sequence = seq.last;

    return {
      number,
      sequenceNumber: sequence,
      year,
      month,
      unitCode: unit.code,
      letterTypeCode: letterType.code,
      unitFormatTemplate: unit.formatTemplate,
    } satisfies GeneratedNumber;
  };

  if (tx) return run(client as Prisma.TransactionClient);
  return prisma.$transaction(run);
}

/**
 * Non-mutating preview of what `allocateNextNumber` would produce. The
 * sequence table is NOT touched.
 */
export async function previewNextNumber(
  unitId: string,
  letterTypeId: string
): Promise<GeneratedNumber | null> {
  const [unit, letterType, seq] = await Promise.all([
    prisma.unit.findUnique({ where: { id: unitId } }),
    prisma.letterType.findUnique({ where: { id: letterTypeId } }),
    (async () => {
      const { year } = getJakartaParts();
      return prisma.numberingSequence.findUnique({
        where: { unitId_letterTypeId_year: { unitId, letterTypeId, year } },
      });
    })(),
  ]);
  if (!unit || unit.deletedAt) return null;
  if (!letterType || letterType.deletedAt) return null;

  const { year, month } = getJakartaParts();
  const render = (sequence: number) =>
    renderFormat(unit.formatTemplate, {
      sequence,
      unitCode: unit.code,
      letterTypeCode: letterType.code,
      month,
      year,
    });
  // Mirror allocateNextNumber: numbers already taken by a manual archive
  // are skipped, so the preview shows what will really be issued.
  let sequence = (seq?.last ?? 0) + 1;
  for (
    let skipped = 0;
    skipped < MAX_SKIPPED_NUMBERS &&
    (await prisma.archive.findUnique({ where: { number: render(sequence) }, select: { id: true } }));
    skipped++
  ) {
    sequence++;
  }

  return {
    number: render(sequence),
    sequenceNumber: sequence,
    year,
    month,
    unitCode: unit.code,
    letterTypeCode: letterType.code,
    unitFormatTemplate: unit.formatTemplate,
  };
}
