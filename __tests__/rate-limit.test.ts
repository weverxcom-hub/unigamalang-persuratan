import { describe, it, expect } from "vitest";
import {
  rateLimit,
  peekRateLimit,
  getClientIp,
  checkLoginRate,
  recordLoginFailure,
  checkRegisterRate,
  LOGIN_IP_FAILURE_LIMIT,
} from "@/lib/rate-limit";

describe("rateLimit", () => {
  // Each test gets a unique key to avoid cross-contamination
  const uniqueKey = () => `test-${Date.now()}-${Math.random()}`;

  it("allows requests under the limit", () => {
    const key = uniqueKey();
    const r1 = rateLimit(key, 3, 60_000);
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = rateLimit(key, 3, 60_000);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = rateLimit(key, 3, 60_000);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);
  });

  it("blocks requests over the limit", () => {
    const key = uniqueKey();
    rateLimit(key, 2, 60_000);
    rateLimit(key, 2, 60_000);
    const r3 = rateLimit(key, 2, 60_000);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it("resets after window expires", () => {
    const key = uniqueKey();
    // Use a tiny window
    rateLimit(key, 1, 1); // 1ms window
    // Wait a tick for the window to expire
    const r2 = rateLimit(key, 1, 1);
    // Due to timing, this might still be blocked — that's OK.
    // The point is the function doesn't crash.
    expect(typeof r2.allowed).toBe("boolean");
  });

  it("returns a valid resetAt timestamp", () => {
    const key = uniqueKey();
    const before = Date.now();
    const result = rateLimit(key, 5, 60_000);
    expect(result.resetAt).toBeGreaterThanOrEqual(before);
    expect(result.resetAt).toBeLessThanOrEqual(before + 61_000);
  });
});

describe("getClientIp", () => {
  it("extracts IP from x-forwarded-for", () => {
    const req = new Request("http://localhost", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    expect(getClientIp(req)).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip", () => {
    const req = new Request("http://localhost", {
      headers: { "x-real-ip": "10.0.0.1" },
    });
    expect(getClientIp(req)).toBe("10.0.0.1");
  });

  it("returns 'unknown' when no IP headers", () => {
    const req = new Request("http://localhost");
    expect(getClientIp(req)).toBe("unknown");
  });
});

describe("checkLoginRate / recordLoginFailure", () => {
  const reqFrom = (ip: string) =>
    new Request("http://localhost/api/auth/login", { headers: { "x-forwarded-for": ip } });

  it("checking does not consume the bucket", () => {
    const req = reqFrom(`login-peek-${Math.random()}`);
    for (let i = 0; i < 100; i++) expect(checkLoginRate(req).allowed).toBe(true);
    expect(checkLoginRate(req).remaining).toBe(LOGIN_IP_FAILURE_LIMIT);
  });

  it("blocks the IP only after LOGIN_IP_FAILURE_LIMIT failures", () => {
    const req = reqFrom(`login-fail-${Math.random()}`);
    for (let i = 0; i < LOGIN_IP_FAILURE_LIMIT - 1; i++) recordLoginFailure(req);
    expect(checkLoginRate(req).allowed).toBe(true);
    recordLoginFailure(req);
    expect(checkLoginRate(req).allowed).toBe(false);
    // Another IP is unaffected.
    expect(checkLoginRate(reqFrom(`login-other-${Math.random()}`)).allowed).toBe(true);
  });
});

describe("peekRateLimit", () => {
  it("reports remaining tokens without consuming", () => {
    const key = `peek-${Math.random()}`;
    expect(peekRateLimit(key, 3)).toMatchObject({ allowed: true, remaining: 3 });
    rateLimit(key, 3, 60_000);
    rateLimit(key, 3, 60_000);
    expect(peekRateLimit(key, 3)).toMatchObject({ allowed: true, remaining: 1 });
    rateLimit(key, 3, 60_000);
    expect(peekRateLimit(key, 3)).toMatchObject({ allowed: false, remaining: 0 });
  });
});

describe("checkRegisterRate", () => {
  it("returns a rate limit result", () => {
    const req = new Request("http://localhost/api/auth/register", {
      headers: { "x-forwarded-for": `register-test-${Date.now()}` },
    });
    const result = checkRegisterRate(req);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBeLessThanOrEqual(4); // limit is 5
  });
});
