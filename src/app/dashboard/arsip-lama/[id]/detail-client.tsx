"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, ShieldCheck, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { letterTypeCodeCandidates } from "@/lib/numbering-2027/catalog";
import { uploadOldArchiveFile } from "@/lib/upload-client";
import {
  OldArchiveFields,
  PHYSICAL_KIND_LABEL,
  TEXTAREA_CLASS,
  toApiBody,
  type OldArchiveValues,
} from "../form";

type RecordData = {
  id: string;
  nomor: string;
  tanggal: string | null;
  tanggalRaw: string;
  perihal: string;
  letterTypeId: string;
  unitId: string | null;
  unitLabelRaw: string;
  direction: "OUTGOING" | "INCOMING";
  counterpart: string | null;
  physicalLocation: string | null;
  physicalKind: OldArchiveValues["physicalKind"] | null;
  confidential: boolean;
  catatan: string | null;
  isPublic: boolean;
  source: string;
  noUrutAsli: number | null;
  sourceLink: string | null;
  createdByEmail: string | null;
  createdAt: string;
  editedAt: string | null;
  withdrawnAt: string | null;
  withdrawnByEmail: string | null;
  withdrawnReason: string | null;
  unit: { id: string; code: string; name: string } | null;
  letterType: { id: string; code: string; name: string };
};

type FileData = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  uploadedByEmail: string;
  uploadedAt: string;
  replacedAt: string | null;
  replaceReason: string | null;
  lastCheckedAt: string | null;
  lastCheckOk: boolean | null;
};

type HistoryRow = {
  action: string;
  actorEmail: string | null;
  createdAt: string;
  metadata: Record<string, unknown> | null;
};

type Duplicates = { viewable: { id: string; nomor: string | null; perihal: string }[]; hiddenCount: number };

const FIELD_LABEL: Record<string, string> = {
  letterTypeId: "Jenis surat",
  unitId: "Unit",
  unitLabelRaw: "Nama unit",
  direction: "Arah",
  nomor: "Nomor",
  tanggal: "Tanggal",
  tanggalRaw: "Catatan tanggal",
  perihal: "Perihal",
  counterpart: "Tujuan / Pengirim",
  physicalLocation: "Lokasi dokumen fisik",
  physicalKind: "Asal pindaian",
  confidential: "Rahasia",
  catatan: "Catatan",
  isPublic: "Publik",
};

const EVENT_LABEL: Record<string, string> = {
  create: "Catatan dibuat",
  edit: "Data diubah",
  withdraw: "Catatan ditarik",
  file_add: "Berkas diunggah",
  file_replace: "Berkas diganti",
  integrity_check: "Keutuhan berkas diperiksa",
};

const CHECK_LABEL: Record<string, string> = {
  OK: "cocok",
  MISMATCH: "TIDAK COCOK",
  MISSING: "berkas tidak ditemukan",
};

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
}

function fmtSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function fmtValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "(kosong)";
  if (v === true) return "ya";
  if (v === false) return "tidak";
  if (v === "OUTGOING") return "Surat keluar";
  if (v === "INCOMING") return "Surat masuk";
  if (typeof v === "string" && v in PHYSICAL_KIND_LABEL) {
    return PHYSICAL_KIND_LABEL[v as keyof typeof PHYSICAL_KIND_LABEL];
  }
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  return String(v);
}

function toValues(r: RecordData): OldArchiveValues {
  return {
    letterTypeId: r.letterTypeId,
    unitId: r.unitId ?? "",
    direction: r.direction,
    nomor: r.nomor,
    tanggal: r.tanggal ? r.tanggal.slice(0, 10) : "",
    tanggalRaw: r.tanggalRaw,
    perihal: r.perihal,
    counterpart: r.counterpart ?? "",
    physicalLocation: r.physicalLocation ?? "",
    physicalKind: r.physicalKind ?? "ASLI",
    confidential: r.confidential,
    catatan: r.catatan ?? "",
  };
}

function publicBlockReason(r: RecordData): string | null {
  if (r.confidential) return "Catatan rahasia tidak bisa ditampilkan ke publik.";
  const code = r.letterType.code;
  const ok =
    letterTypeCodeCandidates("SK").includes(code) || letterTypeCodeCandidates("SE").includes(code);
  return ok ? null : "Hanya SK dan Surat Edaran yang bisa ditampilkan ke publik.";
}

function isPreviewable(mime: string): boolean {
  return mime === "application/pdf" || mime.startsWith("image/");
}

export function DetailClient({
  id,
  units,
  letterTypes,
  canEdit: canEditInitial,
  isSuperAdmin,
  uploadFailed,
}: {
  id: string;
  units: { id: string; code: string; name: string }[];
  letterTypes: { id: string; name: string }[];
  canEdit: boolean;
  isSuperAdmin: boolean;
  uploadFailed: boolean;
}) {
  const [record, setRecord] = useState<RecordData | null>(null);
  const [files, setFiles] = useState<FileData[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    uploadFailed ? "Catatan tersimpan, tetapi berkas gagal diunggah. Unggah ulang dari halaman ini." : null
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editValues, setEditValues] = useState<OldArchiveValues | null>(null);
  const [saving, setSaving] = useState(false);

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);
  const [replaceReason, setReplaceReason] = useState("");
  const [uploading, setUploading] = useState(false);
  const [duplicates, setDuplicates] = useState<Duplicates | null>(null);

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/arsip-lama/${id}`);
      if (!res.ok) throw new Error();
      const json = await res.json();
      setRecord(json.record);
      setFiles(json.files);
      setHistory(json.history);
    } catch {
      setLoadError("Gagal memuat data. Muat ulang halaman.");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loadError) return <p className="text-sm text-destructive">{loadError}</p>;
  if (!record) return <p className="text-sm text-muted-foreground">Memuat...</p>;

  const withdrawn = record.withdrawnAt !== null;
  const canEdit = canEditInitial && !withdrawn;
  const current = files.find((f) => f.replacedAt === null) ?? null;
  const older = files.filter((f) => f.replacedAt !== null);
  const blockReason = publicBlockReason(record);

  async function saveEdit() {
    if (!editValues) return;
    setSaving(true);
    setActionError(null);
    const body: Record<string, unknown> = toApiBody(editValues);
    if (!isSuperAdmin) delete body.unitId; // only Super Admin may move a record
    try {
      const res = await fetch(`/api/arsip-lama/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan");
      setEditing(false);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublic() {
    if (!record) return;
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/arsip-lama/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: !record.isPublic }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal mengubah status publik");
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal mengubah status publik");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/arsip-lama/${id}/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: withdrawReason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal menarik catatan");
      setWithdrawReason("");
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal menarik catatan");
    } finally {
      setBusy(false);
    }
  }

  async function checkIntegrity(fileId: string) {
    setChecking(true);
    setCheckResult(null);
    setActionError(null);
    try {
      const res = await fetch(`/api/arsip-lama/${id}/files/${fileId}/check`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal memeriksa berkas");
      setCheckResult(json.result);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal memeriksa berkas");
    } finally {
      setChecking(false);
    }
  }

  async function onFileChosen(file: File | undefined) {
    if (!file) return;
    if (current && replaceReason.trim().length < 10) {
      setActionError("Alasan penggantian wajib diisi (minimal 10 karakter).");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setUploading(true);
    setActionError(null);
    setDuplicates(null);
    try {
      const { fileId } = await uploadOldArchiveFile(file);
      const res = await fetch(`/api/arsip-lama/${id}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId, ...(current ? { replaceReason } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal melampirkan berkas");
      const dup = json.duplicates as Duplicates | undefined;
      if (dup && dup.viewable.length + dup.hiddenCount > 0) setDuplicates(dup);
      setReplaceReason("");
      setNotice(null);
      setCheckResult(null);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal mengunggah berkas");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const integrityBad =
    checkResult === "MISMATCH" ||
    checkResult === "MISSING" ||
    (checkResult === null && current?.lastCheckOk === false);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{record.perihal}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="font-mono">{record.nomor || "(tanpa nomor)"}</span>
          <Badge variant="outline">{record.letterType.name}</Badge>
          {record.confidential && <Badge variant="destructive">Rahasia</Badge>}
          {record.isPublic && <Badge variant="success">Publik</Badge>}
          {withdrawn && <Badge variant="secondary">Ditarik</Badge>}
          {record.source === "IMPORT_BP3M" && <Badge variant="outline">BP3M</Badge>}
        </div>
      </div>

      {withdrawn && (
        <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
          <p className="font-semibold">Catatan ini sudah ditarik.</p>
          <p>Alasan: {record.withdrawnReason}</p>
          <p className="text-muted-foreground">
            Oleh {record.withdrawnByEmail ?? "-"} pada {fmtDateTime(record.withdrawnAt!)}
          </p>
        </div>
      )}

      {notice && (
        <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">{notice}</div>
      )}
      {actionError && <p className="text-sm text-destructive">{actionError}</p>}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <CardTitle>Data surat</CardTitle>
          {canEdit && !editing && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditValues(toValues(record));
                setEditing(true);
              }}
            >
              Ubah data
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {editing && editValues ? (
            <div className="space-y-4">
              <OldArchiveFields
                values={editValues}
                onChange={setEditValues}
                units={units}
                letterTypes={letterTypes}
                unitLocked={!isSuperAdmin}
              />
              <div className="flex gap-2">
                <Button onClick={saveEdit} disabled={saving}>
                  {saving ? "Menyimpan..." : "Simpan perubahan"}
                </Button>
                <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>
                  Batal
                </Button>
              </div>
            </div>
          ) : (
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Item label="Tanggal" value={record.tanggal ? fmtValue(record.tanggal) : "-"} />
              <Item label="Catatan tanggal" value={record.tanggalRaw} />
              <Item
                label="Unit"
                value={record.unit ? `${record.unit.code} — ${record.unit.name}` : record.unitLabelRaw}
              />
              <Item label="Arah" value={fmtValue(record.direction)} />
              <Item label="Tujuan / Pengirim" value={record.counterpart ?? "-"} />
              <Item label="Lokasi dokumen fisik" value={record.physicalLocation ?? "-"} />
              <Item
                label="Asal pindaian"
                value={record.physicalKind ? PHYSICAL_KIND_LABEL[record.physicalKind] : "-"}
              />
              <Item
                label="Dicatat"
                value={`${record.createdByEmail ?? (record.source === "IMPORT_BP3M" ? "impor BP3M" : "-")}, ${fmtDateTime(record.createdAt)}`}
              />
              {record.noUrutAsli !== null && (
                <Item label="No. urut rekap BP3M" value={String(record.noUrutAsli)} />
              )}
              {record.sourceLink && (
                <div>
                  <dt className="text-muted-foreground">Tautan sumber BP3M</dt>
                  <dd>
                    <a
                      href={record.sourceLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      Buka
                    </a>
                  </dd>
                </div>
              )}
              {record.catatan && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Catatan</dt>
                  <dd className="whitespace-pre-wrap">{record.catatan}</dd>
                </div>
              )}
            </dl>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Berkas</CardTitle>
          {!current && <CardDescription>Belum ada berkas pindaian.</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-4">
          {current && (
            <>
              {isPreviewable(current.mimeType) && (
                <iframe
                  src={`/api/arsip-lama/${id}/files/${current.id}`}
                  title={current.fileName}
                  className="h-[70vh] w-full rounded-md border"
                />
              )}
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <Item label="Nama berkas" value={`${current.fileName} (${fmtSize(current.sizeBytes)})`} />
                <Item
                  label="Diunggah oleh"
                  value={`${current.uploadedByEmail} pada ${fmtDateTime(current.uploadedAt)}`}
                />
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Sidik jari (SHA-256)</dt>
                  <dd className="flex items-center gap-2">
                    <code className="break-all font-mono text-xs">{current.sha256}</code>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Salin sidik jari"
                      onClick={() => navigator.clipboard?.writeText(current.sha256)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </dd>
                </div>
                <Item
                  label="Terakhir diperiksa"
                  value={
                    current.lastCheckedAt
                      ? `${fmtDateTime(current.lastCheckedAt)} — ${
                          checkResult
                            ? CHECK_LABEL[checkResult]
                            : current.lastCheckOk
                              ? "cocok"
                              : "TIDAK COCOK / berkas tidak ditemukan"
                        }`
                      : "Belum pernah"
                  }
                />
              </dl>
              {integrityBad && (
                <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm font-medium text-destructive">
                  Berkas di penyimpanan tidak sama dengan saat diunggah. Laporkan ke Super Admin.
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" asChild>
                  <a href={`/api/arsip-lama/${id}/files/${current.id}`} target="_blank" rel="noopener noreferrer">
                    Buka berkas
                  </a>
                </Button>
                <Button variant="outline" onClick={() => checkIntegrity(current.id)} disabled={checking}>
                  <ShieldCheck className="mr-1 h-4 w-4" />
                  {checking ? "Memeriksa..." : "Periksa keutuhan"}
                </Button>
              </div>
            </>
          )}

          {canEdit && (
            <div className="space-y-2 rounded-md border p-3">
              {current && (
                <div className="space-y-1">
                  <Label htmlFor="al-alasan">Alasan penggantian</Label>
                  <Input
                    id="al-alasan"
                    value={replaceReason}
                    onChange={(e) => setReplaceReason(e.target.value)}
                    placeholder="Minimal 10 karakter, misal: pindaian sebelumnya terpotong"
                  />
                </div>
              )}
              <input
                ref={fileInput}
                type="file"
                className="hidden"
                accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => onFileChosen(e.target.files?.[0])}
              />
              <Button
                onClick={() => fileInput.current?.click()}
                disabled={uploading || (!!current && replaceReason.trim().length < 10)}
              >
                <Upload className="mr-1 h-4 w-4" />
                {uploading ? "Mengunggah..." : current ? "Ganti berkas" : "Unggah berkas"}
              </Button>
              <p className="text-xs text-muted-foreground">
                PDF atau gambar, maksimal 25 MB. Berkas lama tetap disimpan di Riwayat versi.
              </p>
            </div>
          )}

          {duplicates && (
            <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              {duplicates.viewable.length > 0 && (
                <p>
                  Berkas yang sama sudah ada di:{" "}
                  {duplicates.viewable.map((d, i) => (
                    <span key={d.id}>
                      {i > 0 && ", "}
                      <Link href={`/dashboard/arsip-lama/${d.id}`} className="text-primary hover:underline">
                        {d.nomor || d.perihal}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
              {duplicates.hiddenCount > 0 && (
                <p>
                  {duplicates.viewable.length > 0 ? "dan " : "Berkas yang sama sudah ada di "}
                  {duplicates.hiddenCount} arsip lain yang tidak bisa Anda lihat.
                </p>
              )}
            </div>
          )}

          {older.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">Riwayat versi</h3>
              <ul className="space-y-2 text-sm">
                {older.map((f) => (
                  <li key={f.id} className="rounded-md border p-2">
                    <a
                      href={`/api/arsip-lama/${id}/files/${f.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {f.fileName}
                    </a>{" "}
                    <span className="text-muted-foreground">
                      ({fmtSize(f.sizeBytes)}, diunggah {f.uploadedByEmail} {fmtDateTime(f.uploadedAt)}, diganti{" "}
                      {fmtDateTime(f.replacedAt!)})
                    </span>
                    {f.replaceReason && <p className="text-xs">Alasan penggantian: {f.replaceReason}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {isSuperAdmin && !withdrawn && (
        <Card>
          <CardHeader>
            <CardTitle>Pengaturan Super Admin</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Button
                variant="outline"
                onClick={togglePublic}
                disabled={busy || (!record.isPublic && blockReason !== null)}
              >
                {record.isPublic ? "Sembunyikan dari publik" : "Tampilkan ke publik"}
              </Button>
              {!record.isPublic && blockReason && (
                <p className="text-xs text-muted-foreground">{blockReason}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="al-tarik">Alasan penarikan</Label>
              <textarea
                id="al-tarik"
                rows={2}
                value={withdrawReason}
                onChange={(e) => setWithdrawReason(e.target.value)}
                className={TEXTAREA_CLASS}
                placeholder="Minimal 10 karakter"
              />
              <Button
                variant="destructive"
                disabled={busy || withdrawReason.trim().length < 10}
                onClick={() => setWithdrawOpen(true)}
              >
                Tarik catatan
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Riwayat perubahan</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada riwayat.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {history.map((h, i) => {
                const meta = h.metadata ?? {};
                const event = typeof meta.event === "string" ? meta.event : "";
                const changes =
                  event === "edit" && meta.changes && typeof meta.changes === "object"
                    ? (meta.changes as Record<string, { before: unknown; after: unknown }>)
                    : null;
                return (
                  <li key={i} className="border-l-2 pl-3">
                    <p>
                      <span className="font-medium">{EVENT_LABEL[event] ?? h.action}</span>{" "}
                      <span className="text-muted-foreground">
                        — {h.actorEmail ?? "sistem"}, {fmtDateTime(h.createdAt)}
                      </span>
                    </p>
                    {event === "integrity_check" && typeof meta.result === "string" && (
                      <p className="text-xs">Hasil: {CHECK_LABEL[meta.result] ?? meta.result}</p>
                    )}
                    {(event === "file_add" || event === "file_replace") && (
                      <p className="text-xs">
                        {String(meta.fileName ?? "")}
                        {meta.replaceReason ? ` — alasan: ${String(meta.replaceReason)}` : ""}
                      </p>
                    )}
                    {event === "withdraw" && <p className="text-xs">Alasan: {String(meta.reason ?? "")}</p>}
                    {changes && (
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {Object.entries(changes).map(([key, c]) => (
                          <li key={key}>
                            {FIELD_LABEL[key] ?? key}: {fmtValue(c.before)} → {fmtValue(c.after)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={withdrawOpen}
        onOpenChange={setWithdrawOpen}
        title="Tarik catatan ini?"
        description="Catatan yang ditarik tidak bisa diubah lagi dan tidak bisa dikembalikan."
        confirmLabel="Ya, tarik"
        variant="destructive"
        onConfirm={withdraw}
      />
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
