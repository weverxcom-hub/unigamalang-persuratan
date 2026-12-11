/**
 * Pengiriman surat (rapat BAU 11 Des 2026): a letter that is signed but never
 * sent, or a recipient who says it never arrived, should show up in the app.
 *
 *   - Penerima di UNIGA = the units on ArchiveCc. They get the letter in the
 *     app once it is ISSUED and confirm with "Sudah diterima".
 *   - Penerima di luar UNIGA = ArchiveDelivery rows. They have no account, so
 *     the issuer records how and when the letter was sent.
 *
 * ISSUED (signed scan uploaded) stays separate from "terkirim": a missing
 * delivery never blocks a number. Pure module, shared by API, UI and tests.
 */

export const DELIVERY_METHODS = ["FISIK", "POS", "EMAIL", "WHATSAPP", "DIAMBIL", "LAINNYA"] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

export const DELIVERY_METHOD_LABEL: Record<DeliveryMethod, string> = {
  FISIK: "Diantar fisik / kurir",
  POS: "Pos / ekspedisi",
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
  DIAMBIL: "Diambil sendiri",
  LAINNYA: "Lainnya",
};

/** Reminders: issuer after this many days unsent, recipient unit after this many days unconfirmed. */
export const REMIND_ISSUER_AFTER_DAYS = 2;
export const REMIND_RECIPIENT_AFTER_DAYS = 3;
/** The BAU list "belum terkirim" counts a letter as late after this many days. */
export const LATE_AFTER_DAYS = 3;

export const MAX_EXTERNAL_RECIPIENTS = 30;
export const MAX_RECIPIENT_NAME = 200;

export interface DeliverySummary {
  internalTotal: number;
  internalReceived: number;
  externalTotal: number;
  externalSent: number;
}

export function summariseDelivery(input: {
  ccUnits?: { receivedAt: Date | string | null }[];
  deliveries?: { sentAt: Date | string | null }[];
}): DeliverySummary {
  const cc = input.ccUnits ?? [];
  const ext = input.deliveries ?? [];
  return {
    internalTotal: cc.length,
    internalReceived: cc.filter((c) => c.receivedAt).length,
    externalTotal: ext.length,
    externalSent: ext.filter((d) => d.sentAt).length,
  };
}

export type DeliveryState = "NONE" | "INCOMPLETE" | "COMPLETE";

export function deliveryState(s: DeliverySummary): DeliveryState {
  if (s.internalTotal + s.externalTotal === 0) return "NONE";
  return s.internalReceived === s.internalTotal && s.externalSent === s.externalTotal
    ? "COMPLETE"
    : "INCOMPLETE";
}

/** Short Indonesian label for lists, e.g. "Terkirim 1/2 · Diterima 0/3". */
export function deliveryLabel(s: DeliverySummary): string {
  const parts: string[] = [];
  if (s.externalTotal > 0) parts.push(`Terkirim ${s.externalSent}/${s.externalTotal}`);
  if (s.internalTotal > 0) parts.push(`Diterima ${s.internalReceived}/${s.internalTotal}`);
  return parts.join(" · ");
}

/**
 * One recipient per line (or separated by ";"), trimmed, empty lines and
 * case-insensitive duplicates dropped. Returns an error message when too many
 * or too long.
 */
export function parseExternalRecipients(text: string): { names: string[]; error: string | null } {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of (text ?? "").split(/[\n;]+/)) {
    const name = raw.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  if (names.length > MAX_EXTERNAL_RECIPIENTS) {
    return { names, error: `Penerima luar maksimal ${MAX_EXTERNAL_RECIPIENTS}` };
  }
  const tooLong = names.find((n) => n.length > MAX_RECIPIENT_NAME);
  if (tooLong) {
    return { names, error: `Nama penerima terlalu panjang (maks. ${MAX_RECIPIENT_NAME} karakter)` };
  }
  return { names, error: null };
}

/** `now` minus `days` days. */
export function daysAgo(now: Date, days: number): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}
