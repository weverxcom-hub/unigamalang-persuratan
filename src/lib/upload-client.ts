"use client";
import { RELAY_MAX_BYTES } from "@/lib/gdrive-mime";
import { FileReadError, snapshotFile } from "@/lib/file-snapshot";

// Vercel's serverless body limit is 4.5MB; a 3MB binary file becomes a
// ~4MB JSON-encoded data URL once base64-wrapped, leaving very little
// headroom. Cap the inline path at 2MB binary so JSON requests stay
// comfortably under the limit. Larger files require Vercel Blob.
export const INLINE_MAX_BYTES = 2 * 1024 * 1024;
// Drive can comfortably handle large attachments; we still cap to keep
// browser memory + UX reasonable. Server-side init enforces the same limit.
export const GDRIVE_MAX_BYTES = 25 * 1024 * 1024;

const ALLOWED_MIME_PREFIXES = [
  "image/",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export type UploadedAsset =
  | { kind: "gdrive"; fileName: string; url: string; fileId: string }
  | { kind: "blob"; fileName: string; url: string; pathname: string }
  | { kind: "inline"; fileName: string; fileDataUrl: string };

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadError";
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed"));
    reader.readAsDataURL(file);
  });
}

interface ResumablePutResponse {
  id?: string;
  name?: string;
  webViewLink?: string;
}

type GdriveFile = { id: string; name: string; webViewLink: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Thrown when the browser cannot reach Drive at all (network/CORS/blocked). */
class DriveUnreachable extends Error {}

// One browser → Drive attempt: open a session, PUT the bytes, verify.
async function directDriveAttempt(file: File, mimeType: string): Promise<GdriveFile | null> {
  const initRes = await fetch("/api/gdrive/init", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, mimeType, size: file.size }),
  });
  if (initRes.status === 501) return null; // Drive not configured
  if (!initRes.ok) {
    const data = await initRes.json().catch(() => ({}));
    throw new UploadError(data.error || "Gagal membuka sesi upload Drive");
  }
  const { uploadUrl } = (await initRes.json()) as { uploadUrl: string };

  let putRes: Response;
  try {
    putRes = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": mimeType }, body: file });
  } catch (e) {
    // Browsers report network, CORS and blocked requests as TypeError.
    throw new DriveUnreachable(e instanceof Error ? e.message : String(e));
  }
  if (!putRes.ok) {
    if (putRes.status >= 500) throw new DriveUnreachable(`HTTP ${putRes.status}`);
    throw new UploadError(`Gagal mengunggah ke Drive (HTTP ${putRes.status})`);
  }
  const meta = (await putRes.json().catch(() => ({}))) as ResumablePutResponse;
  if (!meta.id) throw new UploadError("Drive tidak mengembalikan ID file");

  const finRes = await fetch("/api/gdrive/finalise", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileId: meta.id }),
  });
  if (!finRes.ok) {
    const data = await finRes.json().catch(() => ({}));
    throw new UploadError(data.error || "Gagal menyelesaikan upload Drive");
  }
  return ((await finRes.json()) as { file: GdriveFile }).file;
}

// Server relay for browsers that cannot reach Drive (files up to 4 MB).
async function relayDriveUpload(file: File): Promise<GdriveFile> {
  const form = new FormData();
  form.append("file", file, file.name);
  let res: Response;
  try {
    res = await fetch("/api/gdrive/upload", { method: "POST", body: form });
  } catch {
    throw new UploadError("Koneksi internet terputus saat mengunggah. Periksa jaringan lalu coba lagi.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new UploadError(data.error || "Gagal mengunggah berkas lewat server");
  return (data as { file: GdriveFile }).file;
}

async function tryGdriveUpload(file: File): Promise<UploadedAsset | null> {
  const mimeType = file.type || "application/octet-stream";
  let saved: GdriveFile | null = null;
  let unreachable: unknown = null;
  // Direct upload with two retries: mobile and campus connections drop often.
  for (let attempt = 0; attempt < 3 && !saved; attempt++) {
    try {
      saved = await directDriveAttempt(file, mimeType);
      if (!saved) return null; // Drive not configured
    } catch (e) {
      if (!(e instanceof DriveUnreachable)) throw e;
      unreachable = e;
      // eslint-disable-next-line no-console
      console.warn(`[gdrive] direct upload attempt ${attempt + 1} failed`, e);
      if (attempt < 2) await sleep(1000 * (attempt + 1));
    }
  }
  if (!saved) {
    if (file.size > RELAY_MAX_BYTES) {
      throw new UploadError(
        "Perangkat ini tidak bisa terhubung ke Google Drive (mungkin terhalang jaringan, VPN, atau pemblokir iklan). " +
          `Coba jaringan lain, atau perkecil berkas di bawah ${RELAY_MAX_BYTES / 1024 / 1024} MB agar bisa dikirim lewat server.`
      );
    }
    // eslint-disable-next-line no-console
    console.warn("[gdrive] direct upload unreachable, using server relay", unreachable);
    saved = await relayDriveUpload(file);
  }
  return { kind: "gdrive", fileName: file.name, url: saved.webViewLink, fileId: saved.id };
}

/**
 * Upload a letter proof to Google Drive:
 *
 * 1. Browser → Drive resumable upload (bytes bypass Vercel's 4.5MB body cap),
 *    retried twice on network errors.
 * 2. If the browser cannot reach Drive, the server uploads it instead
 *    (files up to 4 MB).
 * 3. Only when Drive is not configured at all (local/dev): inline base64 up
 *    to 2MB. The old Vercel Blob fallback is gone: it surfaced English
 *    "Vercel Blob: …" errors to users when it was not set up.
 */
export async function uploadProofAsset(
  _userId: string,
  picked: File
): Promise<UploadedAsset> {
  // Work on an in-memory copy so a retry or the relay never re-reads a file
  // that changed on disk (see file-snapshot.ts).
  let file: File;
  try {
    file = await snapshotFile(picked);
  } catch (e) {
    throw new UploadError(e instanceof FileReadError ? e.message : "Berkas tidak bisa dibaca.");
  }
  if (!ALLOWED_MIME_PREFIXES.some((p) => file.type.startsWith(p))) {
    throw new UploadError("Hanya gambar, PDF, atau Word yang diperbolehkan.");
  }
  if (file.size > GDRIVE_MAX_BYTES) {
    throw new UploadError(
      `Ukuran file melebihi ${Math.floor(GDRIVE_MAX_BYTES / 1024 / 1024)}MB.`
    );
  }

  try {
    const asset = await tryGdriveUpload(file);
    if (asset) return asset;
  } catch (e) {
    if (e instanceof UploadError) throw e;
    throw new UploadError(
      e instanceof Error ? e.message : "Gagal mengunggah ke Google Drive"
    );
  }

  // Drive not configured (local development): inline base64.
  if (file.size > INLINE_MAX_BYTES) {
    throw new UploadError(
      "Penyimpanan berkas belum dikonfigurasi dan ukuran file melebihi 2MB. Mohon perkecil/kompres file."
    );
  }
  const fileDataUrl = await readFileAsDataUrl(file);
  return { kind: "inline", fileName: file.name, fileDataUrl };
}

/**
 * Build the request body for /api/archives/[id]/proof or /api/archives POST
 * given an uploaded asset.
 */
export function assetToProofBody(asset: UploadedAsset): Record<string, unknown> {
  if (asset.kind === "gdrive") {
    return {
      fileName: asset.fileName,
      fileUrl: asset.url,
      gdriveFileId: asset.fileId,
    };
  }
  if (asset.kind === "blob") {
    return {
      fileName: asset.fileName,
      fileUrl: asset.url,
      blobPathname: asset.pathname,
    };
  }
  return {
    fileName: asset.fileName,
    fileDataUrl: asset.fileDataUrl,
  };
}

// Arsip Lama (old-letter scans): PDF and images only, Drive only, 25 MB.
// Mirrors OLD_ARCHIVE_MIME / OLD_ARCHIVE_MAX_BYTES in src/lib/arsip-lama/upload.ts
// (that module is server-side; the lists are duplicated on purpose).
const OLD_ARCHIVE_CLIENT_MIME = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
];
const OLD_ARCHIVE_CLIENT_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Upload an old-letter scan straight to the private Drive folder and return
 * the Drive file id, to be attached with POST /api/arsip-lama/[id]/files.
 * No Blob or inline fallback: an old archive file must live in Drive.
 */
export async function uploadOldArchiveFile(file: File): Promise<{ fileId: string }> {
  if (!OLD_ARCHIVE_CLIENT_MIME.includes(file.type)) {
    throw new UploadError("Hanya PDF atau gambar yang diperbolehkan untuk arsip lama.");
  }
  if (file.size > OLD_ARCHIVE_CLIENT_MAX_BYTES) {
    throw new UploadError("Ukuran berkas melebihi 25MB.");
  }

  const initRes = await fetch("/api/arsip-lama/upload-init", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, mimeType: file.type, size: file.size }),
  });
  if (initRes.status === 501) {
    throw new UploadError("Google Drive belum dikonfigurasi; arsip lama tidak bisa diunggah.");
  }
  if (!initRes.ok) {
    const data = await initRes.json().catch(() => ({}));
    throw new UploadError(data.error || "Gagal membuka sesi upload Drive");
  }
  const { uploadUrl } = (await initRes.json()) as { uploadUrl: string };

  let putRes: Response;
  try {
    putRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
  } catch {
    throw new UploadError("Gagal mengunggah ke Google Drive. Periksa koneksi lalu coba lagi.");
  }
  if (!putRes.ok) {
    throw new UploadError(`Gagal mengunggah ke Drive (HTTP ${putRes.status})`);
  }
  const meta = (await putRes.json().catch(() => ({}))) as ResumablePutResponse;
  if (!meta.id) throw new UploadError("Drive tidak mengembalikan ID file");
  return { fileId: meta.id };
}
