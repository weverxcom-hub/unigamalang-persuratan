import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
const clearSessionCookie = vi.fn();
const update = vi.fn();

vi.mock("@/lib/auth", () => ({ getSession, clearSessionCookie }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { update } } }));

const { POST } = await import("@/app/api/auth/logout/route");

describe("POST /api/auth/logout", () => {
  beforeEach(() => {
    getSession.mockReset();
    clearSessionCookie.mockReset();
    update.mockReset();
  });

  it("revokes the session server-side by bumping sessionVersion", async () => {
    getSession.mockResolvedValue({ userId: "u1", role: "USER" });
    update.mockResolvedValue({});
    const res = await POST();
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { sessionVersion: { increment: 1 } },
    });
    expect(clearSessionCookie).toHaveBeenCalledOnce();
  });

  it("still clears the cookie when there is no valid session", async () => {
    getSession.mockResolvedValue(null);
    await POST();
    expect(update).not.toHaveBeenCalled();
    expect(clearSessionCookie).toHaveBeenCalledOnce();
  });

  it("still clears the cookie when the revoke fails", async () => {
    getSession.mockResolvedValue({ userId: "u1", role: "USER" });
    update.mockRejectedValue(new Error("db down"));
    const res = await POST();
    expect(res.status).toBe(200);
    expect(clearSessionCookie).toHaveBeenCalledOnce();
  });
});
