/**
 * Convert one or more image files (JPEG/PNG/WebP) into a single PDF in the
 * browser using jsPDF. Returned as a `File` so it slots straight into the
 * existing upload flow.
 *
 * Each image becomes one A4-portrait page, letterboxed with a small margin.
 *
 * Robustness (11 Dec 2026: "Gagal memuat gambar" on two 3.3 MB JPEGs in
 * production):
 *  - The real format is read from the file's first bytes, not its name or
 *    MIME type, so a renamed HEIC/WebP is recognised.
 *  - Large photos are downscaled to MAX_EDGE_PX through a canvas, which keeps
 *    the PDF small (and under the 4 MB server relay limit).
 *  - If the browser cannot decode a real JPEG/PNG (memory limits, unusual
 *    encodings), its original bytes are embedded as-is: jsPDF reads the
 *    dimensions from the file header, so no browser decode is needed.
 *  - Errors name the file and say what to do.
 */
import { jsPDF } from "jspdf";
import { unreadableMessage } from "./file-snapshot";

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_MM = 8;
// ~250 dpi across an A4 page: plenty for reading a letter.
const MAX_EDGE_PX = 2400;
const DOWNSCALE_ABOVE_BYTES = 1024 * 1024;

export type SniffedFormat = "JPEG" | "PNG" | "WEBP" | "GIF" | "HEIC" | "UNKNOWN";

/** Identify an image by its magic bytes. */
export function sniffImageFormat(head: Uint8Array): SniffedFormat {
  const b = head;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "JPEG";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "PNG";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "GIF";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "WEBP";
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12).toLowerCase();
    if (["heic", "heix", "hevc", "heim", "heis", "mif1", "msf1"].includes(brand)) return "HEIC";
  }
  return "UNKNOWN";
}

function readImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode"));
    };
    img.src = url;
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`Gagal membaca berkas ${file.name}`));
    reader.readAsDataURL(file);
  });
}

interface PreparedImage {
  dataUrl: string;
  format: "JPEG" | "PNG";
  width: number;
  height: number;
}

// Decode through the browser and re-encode as JPEG, downscaled if needed.
async function viaCanvas(file: File): Promise<PreparedImage> {
  const img = await readImage(file);
  const scale = Math.min(1, MAX_EDGE_PX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("decode");
  ctx.fillStyle = "#fff"; // transparent PNG areas become white, not black
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  if (!dataUrl.startsWith("data:image/jpeg")) throw new Error("decode");
  return { dataUrl, format: "JPEG", width: w, height: h };
}

// Embed the original bytes; jsPDF reads the size from the JPEG/PNG header.
async function rawBytes(file: File, format: "JPEG" | "PNG", pdf: jsPDF): Promise<PreparedImage> {
  const dataUrl = await readAsDataUrl(file);
  const props = pdf.getImageProperties(dataUrl);
  return { dataUrl, format, width: props.width, height: props.height };
}

async function prepareImage(file: File, pdf: jsPDF): Promise<PreparedImage> {
  let head: Uint8Array;
  try {
    head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  } catch {
    throw new Error(unreadableMessage(file.name));
  }
  const format = sniffImageFormat(head);
  if (format === "HEIC") {
    throw new Error(
      `Foto "${file.name}" berformat HEIC (bawaan iPhone) dan tidak bisa dibaca peramban. ` +
        "Ubah ke JPG dulu (di iPhone: Pengaturan › Kamera › Format › Paling Kompatibel), atau unggah sebagai PDF."
    );
  }
  if (format === "JPEG" || format === "PNG") {
    if (file.size <= DOWNSCALE_ABOVE_BYTES) {
      try {
        return await rawBytes(file, format, pdf);
      } catch {
        /* fall through to canvas */
      }
    }
    try {
      return await viaCanvas(file);
    } catch {
      try {
        return await rawBytes(file, format, pdf);
      } catch {
        /* reported below */
      }
    }
  } else {
    try {
      return await viaCanvas(file);
    } catch {
      /* reported below */
    }
  }
  throw new Error(
    `Foto "${file.name}" tidak bisa dibaca (berkas rusak atau formatnya tidak didukung). ` +
      "Coba buka lalu simpan ulang sebagai JPG, atau unggah sebagai PDF."
  );
}

export async function imagesToPdf(files: File[], outputFilename: string): Promise<File> {
  if (files.length === 0) throw new Error("Tidak ada gambar untuk digabung");
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const usableW = A4_WIDTH_MM - MARGIN_MM * 2;
  const usableH = A4_HEIGHT_MM - MARGIN_MM * 2;

  for (let i = 0; i < files.length; i++) {
    const prepared = await prepareImage(files[i], pdf);
    const ratio = prepared.width / prepared.height;
    let drawW = usableW;
    let drawH = usableW / ratio;
    if (drawH > usableH) {
      drawH = usableH;
      drawW = usableH * ratio;
    }
    const offsetX = (A4_WIDTH_MM - drawW) / 2;
    const offsetY = (A4_HEIGHT_MM - drawH) / 2;
    if (i > 0) pdf.addPage();
    pdf.addImage(prepared.dataUrl, prepared.format, offsetX, offsetY, drawW, drawH, undefined, "FAST");
  }

  const blob = pdf.output("blob");
  return new File([blob], outputFilename, { type: "application/pdf", lastModified: Date.now() });
}
