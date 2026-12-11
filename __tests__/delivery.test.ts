import { describe, expect, it } from "vitest";
import {
  daysAgo,
  deliveryLabel,
  deliveryState,
  MAX_EXTERNAL_RECIPIENTS,
  parseExternalRecipients,
  summariseDelivery,
} from "@/lib/delivery";

describe("pengiriman surat", () => {
  const t = new Date("2027-01-05T03:00:00Z");

  it("summarises internal confirmations and external sends", () => {
    const s = summariseDelivery({
      ccUnits: [{ receivedAt: t }, { receivedAt: null }, { receivedAt: null }],
      deliveries: [{ sentAt: t }, { sentAt: null }],
    });
    expect(s).toEqual({ internalTotal: 3, internalReceived: 1, externalTotal: 2, externalSent: 1 });
    expect(deliveryState(s)).toBe("INCOMPLETE");
    expect(deliveryLabel(s)).toBe("Terkirim 1/2 · Diterima 1/3");
  });

  it("is NONE without recipients and COMPLETE when everything is done", () => {
    expect(deliveryState(summariseDelivery({}))).toBe("NONE");
    expect(deliveryLabel(summariseDelivery({}))).toBe("");
    const done = summariseDelivery({ ccUnits: [{ receivedAt: t }], deliveries: [{ sentAt: "2027-01-04" }] });
    expect(deliveryState(done)).toBe("COMPLETE");
    expect(deliveryLabel(summariseDelivery({ ccUnits: [{ receivedAt: null }] }))).toBe("Diterima 0/1");
  });

  it("parses one recipient per line, dropping blanks and duplicates", () => {
    const r = parseExternalRecipients("Wali Kota Malang\n\n  kepala   LLDIKTI  \nwali kota malang; Dinas Pendidikan");
    expect(r.error).toBeNull();
    expect(r.names).toEqual(["Wali Kota Malang", "kepala LLDIKTI", "Dinas Pendidikan"]);
    expect(parseExternalRecipients("").names).toEqual([]);
  });

  it("rejects too many or too long names", () => {
    const many = Array.from({ length: MAX_EXTERNAL_RECIPIENTS + 1 }, (_, i) => `Penerima ${i}`).join("\n");
    expect(parseExternalRecipients(many).error).toMatch(/maksimal/);
    expect(parseExternalRecipients("x".repeat(201)).error).toMatch(/terlalu panjang/);
  });

  it("counts days back", () => {
    expect(daysAgo(t, 2).toISOString()).toBe("2027-01-03T03:00:00.000Z");
  });
});
