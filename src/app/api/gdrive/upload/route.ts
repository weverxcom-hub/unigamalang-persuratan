import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { gdriveAvailable, uploadBytes } from "@/lib/gdrive";
import { PROOF_ALLOWED_MIME, RELAY_MAX_BYTES } from "@/lib/gdrive-mime";

/**
 * POST /api/gdrive/upload (multipart, field "file")
 *
 * Fallback for browsers that cannot PUT to Google Drive directly (blocked or
 * unstable connection to googleapis.com): the server uploads the bytes to
 * the same private folder and returns the same metadata as
 * /api/gdrive/finalise. Limited to RELAY_MAX_BYTES by Vercel's body cap.
 */
export async function POST(req: Request) {
  if (!gdriveAvailable()) {
    return NextResponse.json({ error: "Google Drive tidak terkonfigurasi" }, { status: 501 });
  }
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "Berkas tidak ditemukan" }, { status: 400 });
  }
  const mimeType = file.type || "application/octet-stream";
  if (!PROOF_ALLOWED_MIME.includes(mimeType)) {
    return NextResponse.json({ error: `Jenis file ${mimeType} tidak diizinkan` }, { status: 400 });
  }
  if (file.size === 0 || file.size > RELAY_MAX_BYTES) {
    return NextResponse.json(
      { error: `Ukuran berkas harus di bawah ${RELAY_MAX_BYTES / 1024 / 1024} MB untuk jalur ini` },
      { status: 400 }
    );
  }

  const safe = file.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 180);
  const stamped = `${Date.now()}-${session.userId.slice(0, 8)}-${safe}`;
  try {
    const saved = await uploadBytes(stamped, mimeType, await file.arrayBuffer(), session.userId);
    return NextResponse.json({ file: saved });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error("[/api/gdrive/upload] relay failed", e);
    return NextResponse.json(
      { error: "Server gagal mengirim berkas ke Google Drive. Coba lagi beberapa saat." },
      { status: 502 }
    );
  }
}
