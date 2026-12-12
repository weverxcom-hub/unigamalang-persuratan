import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { lockoutDecision, LOCKOUT_MAX_FAILURES, LOCKOUT_WINDOW_MS } from "@/lib/login-lockout";

describe("lockoutDecision", () => {
  const now = 1_800_000_000_000;

  it("allows logins below the failure limit", () => {
    const r = lockoutDecision(LOCKOUT_MAX_FAILURES - 1, new Date(now - 1000), now);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(1);
  });

  it("locks the account at the limit until the oldest failure leaves the window", () => {
    const oldest = new Date(now - 5 * 60_000);
    const r = lockoutDecision(LOCKOUT_MAX_FAILURES, oldest, now);
    expect(r.allowed).toBe(false);
    expect(r.resetAt).toBe(oldest.getTime() + LOCKOUT_WINDOW_MS);
  });

  it("never reports a reset time in the past", () => {
    const r = lockoutDecision(LOCKOUT_MAX_FAILURES + 5, new Date(now - LOCKOUT_WINDOW_MS - 1), now);
    expect(r.allowed).toBe(false);
    expect(r.resetAt).toBeGreaterThan(now);
  });
});
