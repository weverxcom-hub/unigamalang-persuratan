import { describe, expect, it, vi } from "vitest";
import { checkHealth } from "@/lib/health";

describe("checkHealth", () => {
  it("does not touch the database without ?db=1", async () => {
    const ping = vi.fn();
    const r = await checkHealth({ checkDb: false, ping });
    expect(ping).not.toHaveBeenCalled();
    expect(r.httpStatus).toBe(200);
    expect(r.body.status).toBe("ok");
    expect(r.body.db).toBeUndefined();
  });

  it("reports ok with the query time when the database answers", async () => {
    let t = 1_000;
    const r = await checkHealth({
      checkDb: true,
      ping: async () => {
        t += 42;
      },
      now: () => t,
    });
    expect(r).toMatchObject({ httpStatus: 200, body: { status: "ok", db: "ok", dbMs: 42 } });
  });

  it("returns 503 without leaking the error text when the query fails", async () => {
    const r = await checkHealth({
      checkDb: true,
      ping: async () => {
        throw new Error("password authentication failed for user neondb_owner");
      },
    });
    expect(r.httpStatus).toBe(503);
    expect(r.body).toMatchObject({ status: "error", db: "gagal" });
    expect(JSON.stringify(r.body)).not.toContain("neondb_owner");
  });

  it("returns 503 when the database hangs past the timeout", async () => {
    const r = await checkHealth({ checkDb: true, ping: () => new Promise(() => {}), timeoutMs: 20 });
    expect(r.httpStatus).toBe(503);
  });
});
