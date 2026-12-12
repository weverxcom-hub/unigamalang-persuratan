import { describe, it, expect, vi } from "vitest";

// Login route with auth and audit mocked: "benar" is the only correct password.
vi.mock("@/lib/auth", () => ({
  ALLOWED_EMAIL_DOMAIN: "@unigamalang.ac.id",
  isAllowedEmail: () => true,
  authenticate: vi.fn(async (email: string, password: string) =>
    password === "benar" ? { id: email, email } : null,
  ),
  toSessionPayload: (u: { id: string; email: string }) => ({ userId: u.id, email: u.email }),
  setSessionCookie: vi.fn(async () => {}),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => {}) }));
// The DB-backed per-account lockout (login-lockout.ts) defaults to "allowed".
const lockout = vi.hoisted(() => ({
  check: vi.fn(async () => ({ allowed: true, remaining: 10, resetAt: Date.now() })),
}));
vi.mock("@/lib/login-lockout", () => ({ checkAccountLockout: lockout.check }));

import { POST } from "@/app/api/auth/login/route";
import { LOGIN_IP_FAILURE_LIMIT } from "@/lib/rate-limit";

function login(ip: string, email: string, password: string) {
  return POST(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({ email, password }),
    }),
  );
}

describe("POST /api/auth/login rate limits", () => {
  it("lets 60 people behind one campus IP log in", async () => {
    const ip = `kampus-${Math.random()}`;
    for (let i = 0; i < 60; i++) {
      const res = await login(ip, `staf${i}@unigamalang.ac.id`, "benar");
      expect(res.status).toBe(200);
    }
  });

  it("blocks an IP after too many failed logins, even with a correct password", async () => {
    const ip = `penebak-${Math.random()}`;
    for (let i = 0; i < LOGIN_IP_FAILURE_LIMIT; i++) {
      const res = await login(ip, `korban${i}@unigamalang.ac.id`, "salah");
      expect(res.status).toBe(401);
    }
    const blocked = await login(ip, "lain@unigamalang.ac.id", "benar");
    expect(blocked.status).toBe(429);
  });

  it("still caps attempts per account at 10, across IPs", async () => {
    const email = `target-${Math.random()}@unigamalang.ac.id`;
    for (let i = 0; i < 10; i++) {
      const res = await login(`ip-${i}-${Math.random()}`, email, "salah");
      expect(res.status).toBe(401);
    }
    const blocked = await login(`ip-baru-${Math.random()}`, email, "benar");
    expect(blocked.status).toBe(429);
  });

  it("refuses a correct password while the shared account lockout is active", async () => {
    lockout.check.mockResolvedValueOnce({ allowed: false, remaining: 0, resetAt: Date.now() + 60_000 });
    const res = await login(`ip-${Math.random()}`, `dikunci-${Math.random()}@unigamalang.ac.id`, "benar");
    expect(res.status).toBe(429);
  });
});
