/**
 * Placeholder stored in Archive.number while a USER's draft waits for admin
 * approval (status PENDING). The real number is allocated only on approval
 * (PATCH /api/archives/[id]), so a draft — approved or rejected — never
 * consumes a sequence number and never leaves a hole in the book.
 *
 * Archive.number is @unique, so the placeholder has to be unique too:
 * 6 random bytes, never derived from the counter.
 *
 * Uses the Web Crypto API (global in Node 20+ and browsers) instead of
 * `node:crypto` so client components can import the display helpers below.
 */
const PREFIX = "DRAF-";

/** Shown in lists and dialogs in place of the placeholder. */
export const DRAFT_NUMBER_LABEL = "Menunggu nomor";

export function draftPlaceholderNumber(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(6));
  return PREFIX + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function isDraftPlaceholderNumber(number: string | null | undefined): boolean {
  return typeof number === "string" && /^DRAF-[0-9A-F]{12}$/.test(number);
}

/** The number to show a person: the placeholder becomes "Menunggu nomor". */
export function displayArchiveNumber(number: string): string {
  return isDraftPlaceholderNumber(number) ? DRAFT_NUMBER_LABEL : number;
}
