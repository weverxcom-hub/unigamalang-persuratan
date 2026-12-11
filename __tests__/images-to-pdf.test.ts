import { describe, expect, it } from "vitest";
import { sniffImageFormat } from "@/lib/images-to-pdf";

const bytes = (...xs: (number | string)[]) =>
  new Uint8Array(xs.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])));

describe("sniffImageFormat", () => {
  it("recognises formats by content, not by file name", () => {
    expect(sniffImageFormat(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("JPEG");
    expect(sniffImageFormat(bytes(0x89, "PNG", 0x0d, 0x0a))).toBe("PNG");
    expect(sniffImageFormat(bytes("RIFF", 0, 0, 0, 0, "WEBPVP8 "))).toBe("WEBP");
    expect(sniffImageFormat(bytes(0, 0, 0, 0x18, "ftypheic", 0, 0, 0, 0))).toBe("HEIC");
    expect(sniffImageFormat(bytes(0, 0, 0, 0x18, "ftypmif1", 0, 0, 0, 0))).toBe("HEIC");
    expect(sniffImageFormat(bytes("GIF89a"))).toBe("GIF");
    expect(sniffImageFormat(bytes("%PDF-1.4"))).toBe("UNKNOWN");
  });
});
