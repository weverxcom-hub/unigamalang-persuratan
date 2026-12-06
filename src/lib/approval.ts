import { isDraftPlaceholderNumber } from "./draft-number";

/**
 * What approving a staff (USER) submission does, decided from the stored row.
 *
 * - A draft that still carries the `DRAF-…` placeholder gets a real number
 *   from the counter. A submission that already has a manual number (an
 *   incoming letter's sender number, or a sisipan) keeps it and the counter
 *   is left alone.
 * - A submission that already has its proof attached is issued straight
 *   away; otherwise it waits for proof.
 */
export function approvalPlan(current: {
  number: string;
  fileUrl: string | null;
  fileDataUrl: string | null;
}): { allocateNumber: boolean; status: "ISSUED" | "PENDING_PROOF" } {
  return {
    allocateNumber: isDraftPlaceholderNumber(current.number),
    status: current.fileUrl || current.fileDataUrl ? "ISSUED" : "PENDING_PROOF",
  };
}
