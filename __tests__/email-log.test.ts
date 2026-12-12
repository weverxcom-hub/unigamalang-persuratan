import { afterEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma: { emailLog: { create } } }));

afterEach(() => {
  create.mockReset();
  vi.resetModules();
});

describe("sendEmail logging", () => {
  it("records a skipped send without addresses when email is not configured", async () => {
    delete process.env.RESEND_API_KEY;
    const { sendEmail } = await import("@/lib/email");
    const r = await sendEmail({ to: ["a@x.id", "b@x.id"], subject: "S", html: "<p>h</p>", tags: [{ name: "event", value: "incoming" }] });
    expect(r.skipped).toBe(true);
    expect(create).toHaveBeenCalledWith({
      data: { kind: "incoming", recipients: 2, ok: false, skipped: true, error: null },
    });
    expect(JSON.stringify(create.mock.calls)).not.toContain("x.id");
  });

  it("never fails the email when logging fails", async () => {
    delete process.env.RESEND_API_KEY;
    create.mockRejectedValueOnce(new Error("db down"));
    const { sendEmail } = await import("@/lib/email");
    await expect(sendEmail({ to: "a@x.id", subject: "S", html: "h" })).resolves.toMatchObject({ skipped: true });
  });
});
