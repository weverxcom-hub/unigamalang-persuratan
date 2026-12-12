import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const ping = vi.hoisted(() => vi.fn(async () => [{ "?column?": 1 }]));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: ping } }));

import { GET } from "@/app/api/health/route";

function call(auth?: string) {
  return GET(
    new Request("http://localhost/api/health?db=1", {
      headers: { "x-forwarded-for": `ip-${Math.random()}`, ...(auth ? { authorization: auth } : {}) },
    }),
  );
}

describe("GET /api/health?db=1", () => {
  beforeEach(() => {
    ping.mockClear();
    process.env.CRON_SECRET = "rahasia-uji";
  });
  afterEach(() => {
    delete process.env.CRON_SECRET;
  });

  it("ignores ?db=1 from anonymous callers, so the database stays asleep", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(ping).not.toHaveBeenCalled();
  });

  it("ignores a wrong secret", async () => {
    await call("Bearer salah");
    expect(ping).not.toHaveBeenCalled();
  });

  it("checks the database with the cron secret", async () => {
    await call("Bearer rahasia-uji");
    expect(ping).toHaveBeenCalledTimes(1);
  });
});
