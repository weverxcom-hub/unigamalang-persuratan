/**
 * Aturan titik penandatangan (rapat BAU, 11 Desember 2026).
 *
 * The unit code in a number names the unit that PREPARED the letter. When
 * someone above the head of that unit signs it, a suffix after a dot says who:
 *
 *   21/SKT/111/UNIGA/I/2027     Kepala BAU (no suffix)
 *   4/EKS/111.0/UNIGA/I/2027    prepared by BAU, signed by the Rektor
 *   4/EKS/111.1/UNIGA/I/2027    prepared by BAU, signed by Wakil Rektor I
 *   4/EKS/111.2/UNIGA/I/2027    prepared by BAU, signed by Wakil Rektor II
 *
 * All four share the unit's counter (unit, letter type, year): the suffix
 * changes only how the unit code is printed, never which counter is used.
 *
 * Pure module (no Prisma) so the form, the API and the tests share it.
 */

export const SIGNERS = ["UNIT", "REKTOR", "WR1", "WR2"] as const;
export type Signer = (typeof SIGNERS)[number];

export const SIGNER_SUFFIX: Record<Signer, string> = {
  UNIT: "",
  REKTOR: ".0",
  WR1: ".1",
  WR2: ".2",
};

export const SIGNER_LABEL: Record<Signer, string> = {
  UNIT: "Kepala unit sendiri",
  REKTOR: "Rektor",
  WR1: "Wakil Rektor I",
  WR2: "Wakil Rektor II",
};

/** A Warek's own office: its letters signed by that Warek carry no suffix. */
const OWN_OFFICE: Partial<Record<Signer, string>> = { WR1: "101", WR2: "102" };

/**
 * Letter types the Rektor signs only under the Rektor's own code
 * (`1/SK/UNIGA/I/2027`), never as `111.0`. PKS joined SK, SE and MOU on
 * 12 Des 2026 (keputusan Hari): an agreement binds the university, so the
 * Rektor's PKS carries the Rektor's own number, like its MOU.
 */
const REKTOR_ROOT_ONLY = /^(SK|SE|MOU|PKS)(-|$)/i;

export function isRektorRootOnlyType(letterTypeCode: string): boolean {
  return REKTOR_ROOT_ONLY.test(letterTypeCode);
}

/** The Rektor's own unit: its code IS the signer. */
export const REKTOR_UNIT_CODE = "UNIGA";

/**
 * Null when an OUTGOING letter of this type may be numbered in `unit`,
 * otherwise the Indonesian message to show (audit 31-12-2026, A2).
 *
 * Under the 2027 rule the Rektor's unit only numbers SK, SE, MOU and PKS.
 * Every other letter the Rektor signs carries the preparing unit plus `.0`
 * (`2/EKS/111.0/UNIGA/I/2027`). Nothing enforced this, and December letters
 * went out as `27/INT/UNIGA`. Incoming letters keep the sender's number, so
 * callers must not apply this to them. Units still on a pre-2027 template
 * (`[NO]`) are left alone.
 */
export function validateRektorUnitType(unit: UnitLike, letterTypeCode: string): string | null {
  if (unit.code !== REKTOR_UNIT_CODE || !/\[SEQ\]/i.test(unit.formatTemplate ?? "")) return null;
  if (isRektorRootOnlyType(letterTypeCode)) return null;
  return (
    "Unit UNIGA hanya untuk SK, SE, MOU, dan PKS yang ditandatangani Rektor. " +
    "Untuk surat lain, pilih unit yang menyiapkan surat (mis. 111 BAU), lalu Ditandatangani oleh: Rektor (111.0)."
  );
}

interface UnitLike {
  code: string;
  formatTemplate: string | null | undefined;
}

/**
 * A unit can carry a signer suffix only under the 2027 layout of an ordinary
 * unit: `…/[UNIT_CODE]/UNIGA/…`. Not the Rektor or Yayasan (their code IS
 * the signer), not a prodi (`11/011/SK/FEB/UNIGA`, signed by the Dean), and
 * not before the 2027 rule is applied (old templates have no `/UNIGA`).
 */
export function unitAcceptsSigner(unit: UnitLike | null | undefined): boolean {
  if (!unit?.formatTemplate) return false;
  return /\[UNIT_CODE\]\/UNIGA\b|\[UNIT\]\/UNIGA\b/i.test(unit.formatTemplate);
}

/** The signers offered for `unit`. Always starts with UNIT. */
export function signerOptions(unit: UnitLike | null | undefined): Signer[] {
  if (!unitAcceptsSigner(unit)) return ["UNIT"];
  return SIGNERS.filter((s) => OWN_OFFICE[s] !== unit!.code);
}

/** The unit code as printed in the number. */
export function signerUnitCode(unitCode: string, signer: Signer | null | undefined): string {
  return unitCode + SIGNER_SUFFIX[signer ?? "UNIT"];
}

/**
 * Null when `signer` is allowed for this unit and letter type, otherwise the
 * Indonesian message to show.
 */
export function validateSigner(
  unit: UnitLike,
  letterTypeCode: string,
  signer: Signer
): string | null {
  if (signer === "UNIT") return null;
  if (!unitAcceptsSigner(unit)) {
    return "Pilihan penandatangan hanya untuk unit biasa setelah aturan penomoran 2027 diterapkan";
  }
  if (OWN_OFFICE[signer] === unit.code) {
    return `Surat kantor ${SIGNER_LABEL[signer]} sendiri cukup tanpa titik: pilih "Kepala unit sendiri"`;
  }
  if (signer === "REKTOR" && isRektorRootOnlyType(letterTypeCode)) {
    return "SK, SE, MOU, dan PKS yang ditandatangani Rektor memakai nomor Rektor (unit UNIGA), tanpa kode unit";
  }
  return null;
}
