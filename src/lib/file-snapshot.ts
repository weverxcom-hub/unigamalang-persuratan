/**
 * Read picked files into memory right away.
 *
 * A `File` from an <input type="file"> is only a reference to the file on
 * disk. If the file changes, moves or is still being synced (OneDrive,
 * Google Drive for desktop, Syncthing, a phone or USB drive) between picking
 * and uploading, Chrome later throws NotReadableError ("The requested file
 * could not be read…") and an <img> fails with no detail. Seen in production
 * on 11 Dec 2026. Copying the bytes at pick time makes later steps
 * independent of the disk and surfaces the problem immediately, in Indonesian.
 */
export class FileReadError extends Error {}

export function unreadableMessage(name: string): string {
  return (
    `Berkas "${name}" tidak bisa dibaca oleh peramban. Biasanya karena berkas masih disinkronkan ` +
    "(OneDrive/Google Drive/Syncthing), berasal dari HP atau flashdisk, atau berubah setelah dipilih. " +
    "Salin dulu ke folder Desktop atau Downloads, lalu pilih ulang dari sana."
  );
}

/** True for the DOMException browsers raise when a picked file can no longer be read. */
export function isUnreadableError(e: unknown): boolean {
  const name = (e as { name?: string } | null)?.name;
  return name === "NotReadableError" || name === "NotFoundError" || name === "SecurityError";
}

export async function snapshotFile(file: File): Promise<File> {
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new FileReadError(unreadableMessage(file.name));
  }
  if (bytes.byteLength === 0) {
    throw new FileReadError(`Berkas "${file.name}" kosong (0 byte). Pilih berkas lain.`);
  }
  return new File([bytes], file.name, { type: file.type, lastModified: file.lastModified });
}

export async function snapshotFiles(files: File[]): Promise<File[]> {
  const out: File[] = [];
  for (const f of files) out.push(await snapshotFile(f));
  return out;
}
