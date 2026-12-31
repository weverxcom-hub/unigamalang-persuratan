/**
 * Who may soft-delete which archive (audit 19-12-2026, T2/T7).
 *
 * Deleting hides a letter from every list, so it is only for records that
 * never became an official, numbered letter of the unit:
 *   - USER: own drafts that are still waiting for approval (PENDING).
 *   - ADMIN_UNIT (own unit): drafts (PENDING) and incoming letters (their
 *     number belongs to the sender, no counter involved).
 *   - An outgoing letter that already has a number is cancelled with
 *     "Batalkan nomor (VOID)" instead, so its number stays visible with a
 *     reason. Issued or voided outgoing letters can only be removed by a
 *     Super Admin.
 * The proof file in Google Drive is never deleted together with the record.
 */
export type DeleteActor = { role: "SUPER_ADMIN" | "ADMIN_UNIT" | "USER"; userId: string; unitId: string | null };
export type DeleteTarget = {
  status: string;
  direction: string;
  unitId: string;
  createdById: string | null;
};
export type DeleteDecision = { ok: true } | { ok: false; status: 403 | 409; error: string };

export function deleteDecision(actor: DeleteActor, a: DeleteTarget): DeleteDecision {
  if (actor.role === "SUPER_ADMIN") return { ok: true };

  const sameUnit = actor.unitId !== null && actor.unitId === a.unitId;
  if (!sameUnit) return { ok: false, status: 403, error: "Akses ditolak" };

  if (actor.role === "USER") {
    if (a.createdById === actor.userId && a.status === "PENDING") return { ok: true };
    return {
      ok: false,
      status: 403,
      error: "Staf hanya dapat menghapus draf sendiri yang belum disetujui. Hubungi Admin Unit.",
    };
  }

  // ADMIN_UNIT, own unit
  if (a.status === "PENDING" || a.direction === "INCOMING") return { ok: true };
  if (a.status === "PENDING_PROOF" || a.status === "OVERDUE") {
    return {
      ok: false,
      status: 409,
      error: "Nomor yang sudah keluar tidak dihapus. Gunakan \"Batalkan nomor (VOID)\" dengan alasan agar nomor tetap tercatat.",
    };
  }
  return {
    ok: false,
    status: 409,
    error: "Surat keluar yang sudah Terbit atau Dibatalkan hanya dapat dihapus Super Admin (BAU).",
  };
}

export function canDelete(actor: DeleteActor, a: DeleteTarget): boolean {
  return deleteDecision(actor, a).ok;
}
