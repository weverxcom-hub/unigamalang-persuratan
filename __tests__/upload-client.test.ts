import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadProofAsset, UploadError } from "@/lib/upload-client";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const driveFile = { id: "drive-id-123", name: "x.pdf", webViewLink: "https://drive.google.com/file/d/drive-id-123/view" };

function pdf(bytes: number) {
  return new File([new Uint8Array(bytes)], "surat.pdf", { type: "application/pdf" });
}

afterEach(() => vi.unstubAllGlobals());

describe("uploadProofAsset", () => {
  it("uploads straight to Drive when the browser can reach it", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      if (url === "/api/gdrive/init") return json({ uploadUrl: "https://upload.example/s1" });
      if (url.startsWith("https://upload.example")) return json({ id: "drive-id-123" });
      if (url === "/api/gdrive/finalise") return json({ file: driveFile });
      throw new Error(`unexpected ${url}`);
    });
    const asset = await uploadProofAsset("u", pdf(1000));
    expect(asset).toMatchObject({ kind: "gdrive", fileId: "drive-id-123" });
    expect(calls).not.toContain("/api/gdrive/upload");
  });

  it("retries, then relays through the server when Drive is unreachable", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      if (url === "/api/gdrive/init") return json({ uploadUrl: "https://upload.example/s" });
      if (url.startsWith("https://upload.example")) throw new TypeError("Failed to fetch");
      if (url === "/api/gdrive/upload") return json({ file: driveFile });
      throw new Error(`unexpected ${url}`);
    });
    const asset = await uploadProofAsset("u", pdf(1000));
    expect(asset).toMatchObject({ kind: "gdrive", fileId: "drive-id-123" });
    expect(calls.filter((c) => c === "/api/gdrive/init")).toHaveLength(3);
    expect(calls.at(-1)).toBe("/api/gdrive/upload");
    expect(calls.some((c) => c.includes("blob"))).toBe(false);
  }, 15000);

  it("explains in Indonesian when a large file cannot reach Drive", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      if (url === "/api/gdrive/init") return json({ uploadUrl: "https://upload.example/s" });
      throw new TypeError("Failed to fetch");
    });
    const err = await uploadProofAsset("u", pdf(5 * 1024 * 1024)).catch((e) => e);
    expect(err).toBeInstanceOf(UploadError);
    expect(err.message).toMatch(/tidak bisa terhubung ke Google Drive/);
    expect(err.message).not.toMatch(/Vercel/);
  }, 15000);
});

describe("unreadable files", () => {
  it("explains in Indonesian when the picked file can no longer be read", async () => {
    const f = pdf(1000);
    Object.defineProperty(f, "arrayBuffer", {
      value: () => Promise.reject(new DOMException("The requested file could not be read", "NotReadableError")),
    });
    const err = await uploadProofAsset("u", f).catch((e) => e);
    expect(err).toBeInstanceOf(UploadError);
    expect(err.message).toMatch(/tidak bisa dibaca oleh peramban/);
    expect(err.message).toMatch(/Desktop atau Downloads/);
  });
});
