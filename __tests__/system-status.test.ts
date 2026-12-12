import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/email", () => ({ EMAIL_AVAILABLE: true }));
vi.mock("@/lib/gdrive", () => ({ gdriveAvailable: () => true }));

const { usageLevel, jakartaDayStart, projectMonthEnd, planLimits } = await import("@/lib/system-status");

describe("system status helpers", () => {
  it("grades usage against a limit", () => {
    expect(usageLevel(0, 100)).toBe("aman");
    expect(usageLevel(69, 100)).toBe("aman");
    expect(usageLevel(70, 100)).toBe("waspada");
    expect(usageLevel(90, 100)).toBe("bahaya");
    expect(usageLevel(100, 100)).toBe("habis");
    expect(usageLevel(5, 0)).toBe("aman");
  });

  it("finds the Jakarta day start", () => {
    // 11 Dec 2026 20:00 UTC = 12 Dec 03:00 WIB → day starts 11 Dec 17:00 UTC.
    expect(jakartaDayStart(new Date("2026-12-11T20:00:00Z")).toISOString()).toBe("2026-12-11T17:00:00.000Z");
    expect(jakartaDayStart(new Date("2026-12-11T16:59:00Z")).toISOString()).toBe("2026-12-10T17:00:00.000Z");
  });

  it("projects month-to-date usage linearly", () => {
    const start = new Date("2026-12-01T00:00:00Z");
    const end = new Date("2026-12-31T00:00:00Z");
    expect(projectMonthEnd(100, new Date("2026-12-16T00:00:00Z"), start, end)).toBe(200);
    expect(projectMonthEnd(7, start, start, end)).toBe(7);
  });

  it("uses free-plan defaults unless overridden", () => {
    expect(planLimits()).toEqual({ emailPerDay: 100, emailPerMonth: 3000, dbStorageMb: 512, computeHours: 100 });
    process.env.EMAIL_DAILY_LIMIT = "3000";
    expect(planLimits().emailPerDay).toBe(3000);
    delete process.env.EMAIL_DAILY_LIMIT;
  });
});
