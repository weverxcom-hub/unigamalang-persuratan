"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uploadOldArchiveFile, UploadError } from "@/lib/upload-client";

export type OldArchiveValues = {
  letterTypeId: string;
  unitId: string;
  direction: "OUTGOING" | "INCOMING";
  nomor: string;
  tanggal: string; // YYYY-MM-DD or ""
  tanggalRaw: string;
  perihal: string;
  counterpart: string;
  physicalLocation: string;
  physicalKind: "ASLI" | "SALINAN" | "TIDAK_ADA";
  confidential: boolean;
  catatan: string;
};

export const EMPTY_VALUES: OldArchiveValues = {
  letterTypeId: "",
  unitId: "",
  direction: "OUTGOING",
  nomor: "",
  tanggal: "",
  tanggalRaw: "",
  perihal: "",
  counterpart: "",
  physicalLocation: "",
  physicalKind: "ASLI",
  confidential: false,
  catatan: "",
};

/** Body for POST /api/arsip-lama and PATCH /api/arsip-lama/[id]. */
export function toApiBody(v: OldArchiveValues) {
  return {
    letterTypeId: v.letterTypeId,
    unitId: v.unitId,
    direction: v.direction,
    nomor: v.nomor,
    tanggal: v.tanggal || null,
    tanggalRaw: v.tanggalRaw,
    perihal: v.perihal,
    counterpart: v.counterpart || null,
    physicalLocation: v.physicalLocation || null,
    physicalKind: v.physicalKind,
    confidential: v.confidential,
    catatan: v.catatan || null,
  };
}

export const PHYSICAL_KIND_LABEL: Record<OldArchiveValues["physicalKind"], string> = {
  ASLI: "Dokumen asli",
  SALINAN: "Salinan",
  TIDAK_ADA: "Tidak ada dokumen fisik",
};

export const TEXTAREA_CLASS =
  "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const HELP = "text-xs text-muted-foreground";

/** The record fields, shared by the "Tambah" form and the "Ubah data" form. */
export function OldArchiveFields({
  values,
  onChange,
  units,
  letterTypes,
  unitLocked,
  onNomorBlur,
  nomorWarning,
}: {
  values: OldArchiveValues;
  onChange: (next: OldArchiveValues) => void;
  units: { id: string; code: string; name: string }[];
  letterTypes: { id: string; name: string }[];
  unitLocked: boolean;
  onNomorBlur?: () => void;
  nomorWarning?: string | null;
}) {
  const set = <K extends keyof OldArchiveValues>(key: K, value: OldArchiveValues[K]) =>
    onChange({ ...values, [key]: value });

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="space-y-1">
        <Label>
          Jenis surat <span className="text-destructive">*</span>
        </Label>
        <Select value={values.letterTypeId} onValueChange={(v) => set("letterTypeId", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Pilih jenis surat" />
          </SelectTrigger>
          <SelectContent>
            {letterTypes.map((lt) => (
              <SelectItem key={lt.id} value={lt.id}>
                {lt.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className={HELP}>
          Bila tidak ada yang cocok, pilih yang terdekat dan tulis jenis aslinya di Catatan.
        </p>
      </div>

      <div className="space-y-1">
        <Label>
          Unit <span className="text-destructive">*</span>
        </Label>
        <Select
          value={values.unitId}
          onValueChange={(v) => set("unitId", v)}
          disabled={unitLocked}
        >
          <SelectTrigger>
            <SelectValue placeholder="Pilih unit" />
          </SelectTrigger>
          <SelectContent>
            {units.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.code} — {u.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label>Arah</Label>
        <Select
          value={values.direction}
          onValueChange={(v) => set("direction", v as OldArchiveValues["direction"])}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="OUTGOING">Surat keluar</SelectItem>
            <SelectItem value="INCOMING">Surat masuk</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="al-nomor">Nomor surat</Label>
        <Input
          id="al-nomor"
          value={values.nomor}
          onChange={(e) => set("nomor", e.target.value)}
          onBlur={onNomorBlur}
        />
        <p className={HELP}>Kosongkan bila surat tidak bernomor</p>
        {nomorWarning && <p className="text-xs font-medium text-amber-600">{nomorWarning}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor="al-tanggal">Tanggal surat</Label>
        <Input
          id="al-tanggal"
          type="date"
          value={values.tanggal}
          onChange={(e) => set("tanggal", e.target.value)}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="al-tanggal-raw">Catatan tanggal</Label>
        <Input
          id="al-tanggal-raw"
          value={values.tanggalRaw}
          onChange={(e) => set("tanggalRaw", e.target.value)}
          placeholder="Misal: sekitar Maret 1998"
        />
      </div>

      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="al-perihal">
          Perihal <span className="text-destructive">*</span>
        </Label>
        <textarea
          id="al-perihal"
          rows={2}
          value={values.perihal}
          onChange={(e) => set("perihal", e.target.value)}
          className={TEXTAREA_CLASS}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="al-counterpart">Tujuan / Pengirim</Label>
        <Input
          id="al-counterpart"
          value={values.counterpart}
          onChange={(e) => set("counterpart", e.target.value)}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="al-lokasi">Lokasi dokumen fisik</Label>
        <Input
          id="al-lokasi"
          value={values.physicalLocation}
          onChange={(e) => set("physicalLocation", e.target.value)}
          placeholder="Misal: Lemari B, boks 12, map 1998"
        />
      </div>

      <div className="space-y-1">
        <Label>Asal pindaian</Label>
        <Select
          value={values.physicalKind}
          onValueChange={(v) => set("physicalKind", v as OldArchiveValues["physicalKind"])}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(PHYSICAL_KIND_LABEL) as OldArchiveValues["physicalKind"][]).map((k) => (
              <SelectItem key={k} value={k}>
                {PHYSICAL_KIND_LABEL[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <label className="flex items-center gap-2 pt-6 text-sm font-medium">
          <input
            type="checkbox"
            checked={values.confidential}
            onChange={(e) => set("confidential", e.target.checked)}
          />
          Rahasia
        </label>
        <p className={HELP}>Hanya Admin Unit dan Super Admin yang bisa melihat</p>
      </div>

      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="al-catatan">Catatan</Label>
        <textarea
          id="al-catatan"
          rows={3}
          value={values.catatan}
          onChange={(e) => set("catatan", e.target.value)}
          className={TEXTAREA_CLASS}
        />
      </div>
    </div>
  );
}

export function NewOldArchiveForm({
  units,
  letterTypes,
  lockedUnitId,
}: {
  units: { id: string; code: string; name: string }[];
  letterTypes: { id: string; name: string }[];
  /** ADMIN_UNIT: their own unit, not changeable. */
  lockedUnitId: string | null;
}) {
  const router = useRouter();
  const [values, setValues] = useState<OldArchiveValues>({
    ...EMPTY_VALUES,
    unitId: lockedUnitId ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [nomorWarning, setNomorWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkNomor() {
    const nomor = values.nomor.trim();
    if (!nomor || !values.unitId) {
      setNomorWarning(null);
      return;
    }
    const params = new URLSearchParams({ nomorExact: nomor, unitId: values.unitId, pageSize: "1" });
    try {
      const res = await fetch(`/api/arsip-lama?${params.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as { total: number };
      setNomorWarning(
        json.total > 0
          ? `Nomor ini sudah ada di Arsip Lama unit ini (${json.total} catatan). Tetap bisa disimpan.`
          : null
      );
    } catch {
      // Only a hint; ignore network errors.
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!values.letterTypeId) return setError("Jenis surat wajib dipilih");
    if (!values.unitId) return setError("Unit wajib dipilih");
    if (values.perihal.trim().length < 3) return setError("Perihal minimal 3 karakter");

    setSaving(true);
    let id: string;
    try {
      const res = await fetch("/api/arsip-lama", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toApiBody(values)),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan");
      id = json.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan");
      setSaving(false);
      return;
    }

    let uploadFailed = false;
    if (file) {
      try {
        const { fileId } = await uploadOldArchiveFile(file);
        const res = await fetch(`/api/arsip-lama/${id}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileId }),
        });
        if (!res.ok) uploadFailed = true;
      } catch (err) {
        if (!(err instanceof UploadError)) console.error(err); // eslint-disable-line no-console
        uploadFailed = true;
      }
    }
    router.push(`/dashboard/arsip-lama/${id}${uploadFailed ? "?unggah=gagal" : ""}`);
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <OldArchiveFields
        values={values}
        onChange={(next) => {
          if (next.nomor !== values.nomor || next.unitId !== values.unitId) setNomorWarning(null);
          setValues(next);
        }}
        units={units}
        letterTypes={letterTypes}
        unitLocked={lockedUnitId !== null}
        onNomorBlur={checkNomor}
        nomorWarning={nomorWarning}
      />

      <div className="space-y-1">
        <Label htmlFor="al-berkas">Berkas pindaian</Label>
        <Input
          id="al-berkas"
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <p className={HELP}>
          PDF atau gambar, maksimal 25 MB. Surat berhalaman banyak dijadikan satu PDF.
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Menyimpan..." : "Simpan"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/dashboard/arsip-lama")}>
          Batal
        </Button>
      </div>
    </form>
  );
}
