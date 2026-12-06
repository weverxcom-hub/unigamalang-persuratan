import { describe, it, expect } from "vitest";
import { getJakartaParts, jakartaDateString, jakartaMonthStart, jakartaYearRange } from "@/lib/timezone";

describe("jakartaYearRange", () => {
  it("starts and ends at midnight WIB (17:00 UTC the day before)", () => {
    const r = jakartaYearRange(2027);
    expect(r.gte.toISOString()).toBe("2026-12-31T17:00:00.000Z");
    expect(r.lt.toISOString()).toBe("2027-12-31T17:00:00.000Z");
  });

  it("puts a letter allocated 03:00 WIB on 1 January in the new year", () => {
    const allocated = new Date("2026-12-31T20:00:00Z"); // 1 Jan 2027 03:00 WIB
    expect(getJakartaParts(allocated).year).toBe(2027);
    const r = jakartaYearRange(2027);
    expect(allocated >= r.gte && allocated < r.lt).toBe(true);
  });

  it("keeps date-only values (UTC midnight) in their own year", () => {
    const r2026 = jakartaYearRange(2026);
    const lastDay = new Date("2026-12-31"); // stored as 2026-12-31T00:00Z
    const firstDay = new Date("2027-01-01");
    expect(lastDay >= r2026.gte && lastDay < r2026.lt).toBe(true);
    expect(firstDay < r2026.lt).toBe(false);
  });
});

describe("jakartaMonthStart", () => {
  it("rolls month 13 into January of the next year", () => {
    expect(jakartaMonthStart(2026, 13).toISOString()).toBe(jakartaYearRange(2027).gte.toISOString());
  });
});

describe("jakartaDateString", () => {
  it("gives the WIB calendar day before 07:00 WIB", () => {
    expect(jakartaDateString(new Date("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
  });
});
