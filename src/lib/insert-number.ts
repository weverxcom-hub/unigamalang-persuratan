import { splitTemplate } from "./format";
import { signerUnitCode, type Signer } from "./signer";

/**
 * Server-side check for a surat sisipan number (audit 19-12-2026, T1).
 *
 * The form only lets the user type the sequence part, but the API used to
 * accept any string. A sisipan typed as a plain integer ahead of the counter
 * (`37` instead of `36.1`) would later collide with the automatic number and
 * block that (unit, jenis, year) counter. A sisipan must therefore:
 *   - carry the unit's own prefix/suffix for the letter's month and year
 *     (same split the form uses), and
 *   - have a sequence part of the form `<base>.<suffix>` (36.1, 24.A, 024.1),
 *     where `base` is a number that has already been issued (1..lastIssued).
 */
export type InsertNumberCheck =
  | { ok: true; base: number; sequencePart: string }
  | { ok: false; error: string };

const SEQUENCE_PART = /^(\d+)\.([0-9]+|[A-Za-z])$/;

export function checkInsertNumber(opts: {
  number: string;
  template: string;
  unitCode: string;
  signer: Signer;
  letterTypeCode: string;
  month: number;
  year: number;
  lastIssued: number;
}): InsertNumberCheck {
  const number = opts.number.trim();
  const { prefix, suffix } = splitTemplate(opts.template, {
    unitCode: signerUnitCode(opts.unitCode, opts.signer),
    letterTypeCode: opts.letterTypeCode,
    month: opts.month,
    year: opts.year,
  });
  const example = `${prefix}24.1${suffix}`;
  if (
    number.length <= prefix.length + suffix.length ||
    !number.startsWith(prefix) ||
    !number.endsWith(suffix)
  ) {
    return {
      ok: false,
      error: `Format nomor sisipan tidak sesuai unit, jenis surat, dan tanggal surat. Contoh yang benar: ${example}`,
    };
  }
  const sequencePart = number.slice(prefix.length, number.length - suffix.length);
  const m = sequencePart.match(SEQUENCE_PART);
  if (!m) {
    return {
      ok: false,
      error: `Nomor sisipan harus berbentuk nomor yang sudah ada + titik + angka/huruf, mis. 24.1 atau 24.A (bukan "${sequencePart}").`,
    };
  }
  const base = Number(m[1]);
  if (opts.lastIssued < 1) {
    return {
      ok: false,
      error: `Belum ada nomor ${opts.letterTypeCode} yang keluar untuk unit ini pada tahun ${opts.year}. Ambil nomor biasa, bukan sisipan.`,
    };
  }
  if (base < 1 || base > opts.lastIssued) {
    return {
      ok: false,
      error: `Sisipan harus disisipkan setelah nomor yang sudah keluar (1 sampai ${opts.lastIssued}). Nomor ${base} belum keluar.`,
    };
  }
  return { ok: true, base, sequencePart };
}
