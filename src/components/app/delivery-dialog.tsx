"use client";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Circle, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CcUnitPicker, type CcUnitOption } from "@/components/app/cc-unit-picker";
import {
  DELIVERY_METHOD_LABEL,
  DELIVERY_METHODS,
  deliveryLabel,
  deliveryState,
  parseExternalRecipients,
  type DeliveryMethod,
  type DeliverySummary,
} from "@/lib/delivery";
import { formatDate } from "@/lib/utils";

interface DeliveryData {
  archiveId: string;
  number: string;
  status: string;
  summary: DeliverySummary;
  canManage: boolean;
  canConfirm: boolean;
  internal: {
    unitId: string;
    code: string;
    name: string;
    receivedAt: string | null;
    receivedByName: string | null;
    tracked: boolean;
  }[];
  external: {
    id: string;
    name: string;
    method: DeliveryMethod | null;
    sentAt: string | null;
    note: string | null;
    sentByName: string | null;
  }[];
}

function todayJakarta(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/** Small clickable status chip for lists. Renders nothing without recipients. */
export function DeliveryChip({ summary, onClick }: { summary?: DeliverySummary; onClick: () => void }) {
  if (!summary) return null;
  const state = deliveryState(summary);
  if (state === "NONE") return null;
  return (
    <button type="button" onClick={onClick} title="Lihat pengiriman">
      <Badge
        variant="outline"
        className={
          state === "COMPLETE"
            ? "border-green-400 bg-green-50 text-green-900"
            : "border-amber-400 bg-amber-50 text-amber-900"
        }
      >
        {deliveryLabel(summary)}
      </Badge>
    </button>
  );
}

export function DeliveryDialog({
  archive,
  units,
  onOpenChange,
  onChanged,
}: {
  archive: { id: string; number: string; subject: string } | null;
  /** All active units, for adding UNIGA recipients. */
  units: CcUnitOption[];
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  const [data, setData] = useState<DeliveryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newExternal, setNewExternal] = useState("");
  const [newInternal, setNewInternal] = useState<string[]>([]);
  const [sending, setSending] = useState<{ id: string; method: DeliveryMethod; sentAt: string; note: string } | null>(
    null
  );

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/archives/${id}/delivery`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal memuat data pengiriman");
      setData(json.delivery);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data pengiriman");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setNewExternal("");
    setNewInternal([]);
    setSending(null);
    if (archive) load(archive.id);
  }, [archive, load]);

  async function act(body: Record<string, unknown>) {
    if (!archive) return false;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/archives/${archive.id}/delivery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Gagal (HTTP ${res.status})`);
      setData(json.delivery);
      onChanged();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addExternal() {
    const { names, error: parseError } = parseExternalRecipients(newExternal);
    if (parseError) return setError(parseError);
    if (names.length === 0) return setError("Tulis nama penerima, satu per baris");
    if (await act({ action: "add_external", names })) setNewExternal("");
  }

  async function addInternal() {
    if (newInternal.length === 0) return setError("Pilih unit penerima");
    if (await act({ action: "add_internal", unitIds: newInternal })) setNewInternal([]);
  }

  async function saveSent() {
    if (!sending) return;
    const ok = await act({
      action: "mark_sent",
      deliveryId: sending.id,
      method: sending.method,
      sentAt: sending.sentAt,
      note: sending.note,
    });
    if (ok) setSending(null);
  }

  const issued = data?.status === "ISSUED";
  const existingInternal = new Set(data?.internal.map((i) => i.unitId) ?? []);
  const pickable = units.filter((u) => !existingInternal.has(u.id));

  return (
    <Dialog open={!!archive} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pengiriman Surat</DialogTitle>
          <DialogDescription>
            <span className="font-mono">{archive?.number}</span> · {archive?.subject}
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
          </p>
        )}
        {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

        {data && (
          <div className="space-y-5 text-sm">
            {!issued && (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
                Surat belum berstatus <strong>Terbit</strong>. Unggah dulu scan surat yang sudah ditandatangani. Setelah
                itu unit penerima di UNIGA mendapat suratnya, dan pengiriman ke penerima luar bisa dicatat.
              </p>
            )}

            {data.canConfirm && (
              <div className="rounded-md border border-primary/40 bg-primary/5 p-3">
                <p className="mb-2">Surat ini dikirim untuk unit Anda. Sudah Anda terima dan baca?</p>
                <Button onClick={() => act({ action: "confirm_received" })} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Sudah diterima
                </Button>
              </div>
            )}

            <section className="space-y-2">
              <h3 className="font-semibold">Penerima di UNIGA</h3>
              <p className="text-xs text-muted-foreground">
                Unit penerima melihat surat ini di aplikasi setelah Terbit, mendapat email, lalu menekan &quot;Sudah
                diterima&quot;.
              </p>
              {data.internal.length === 0 ? (
                <p className="text-xs italic text-muted-foreground">Belum ada.</p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {data.internal.map((i) => (
                    <li key={i.unitId} className="flex items-start gap-2 px-3 py-2">
                      {i.receivedAt ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <div className="flex-1">
                        <span className="font-mono text-xs">{i.code}</span> {i.name}
                        <p className="text-xs text-muted-foreground">
                          {!i.tracked
                            ? "Tembusan lama (sebelum ada konfirmasi penerimaan)"
                            : i.receivedAt
                            ? `Diterima ${formatDate(i.receivedAt)}${i.receivedByName ? ` oleh ${i.receivedByName}` : ""}`
                            : issued
                              ? "Belum dikonfirmasi"
                              : "Menunggu surat Terbit"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {data.canManage && (
                <div className="space-y-2 rounded-md border border-dashed p-2">
                  <Label className="text-xs">Tambah unit penerima</Label>
                  <CcUnitPicker units={pickable} value={newInternal} onChange={setNewInternal} />
                  <Button size="sm" variant="outline" onClick={addInternal} disabled={busy || newInternal.length === 0}>
                    <Plus className="h-4 w-4" /> Tambahkan
                  </Button>
                </div>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold">Penerima di luar UNIGA</h3>
              <p className="text-xs text-muted-foreground">
                Catat cara dan tanggal kirim. Tulis di keterangan bukti yang ada: nomor resi, alamat email, nama yang
                menerima surat fisik, atau &quot;WA sudah centang biru&quot;.
              </p>
              {data.external.length === 0 ? (
                <p className="text-xs italic text-muted-foreground">Belum ada.</p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {data.external.map((d) => (
                    <li key={d.id} className="space-y-2 px-3 py-2">
                      <div className="flex items-start gap-2">
                        {d.sentAt ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="flex-1">
                          <p className="font-medium">{d.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {d.sentAt
                              ? `${d.method ? DELIVERY_METHOD_LABEL[d.method] : "Terkirim"} · ${formatDate(d.sentAt)}${
                                  d.sentByName ? ` · dicatat ${d.sentByName}` : ""
                                }`
                              : "Belum dikirim"}
                          </p>
                          {d.note && <p className="text-xs">Keterangan: {d.note}</p>}
                        </div>
                        {data.canManage && issued && sending?.id !== d.id && (
                          <Button
                            size="sm"
                            variant={d.sentAt ? "ghost" : "default"}
                            onClick={() =>
                              setSending({
                                id: d.id,
                                method: d.method ?? "FISIK",
                                sentAt: d.sentAt ? d.sentAt.slice(0, 10) : todayJakarta(),
                                note: d.note ?? "",
                              })
                            }
                          >
                            {d.sentAt ? "Ubah" : "Tandai terkirim"}
                          </Button>
                        )}
                        {data.canManage && !d.sentAt && (
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Hapus penerima ${d.name}`}
                            onClick={() => act({ action: "remove_external", deliveryId: d.id })}
                            disabled={busy}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                      {sending?.id === d.id && (
                        <div className="grid gap-2 rounded-md bg-muted/40 p-2 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Cara kirim</Label>
                            <Select
                              value={sending.method}
                              onValueChange={(v) => setSending({ ...sending, method: v as DeliveryMethod })}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {DELIVERY_METHODS.map((m) => (
                                  <SelectItem key={m} value={m}>
                                    {DELIVERY_METHOD_LABEL[m]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Tanggal kirim</Label>
                            <Input
                              type="date"
                              value={sending.sentAt}
                              max={todayJakarta()}
                              onChange={(e) => setSending({ ...sending, sentAt: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 sm:col-span-2">
                            <Label className="text-xs">Keterangan / bukti (opsional)</Label>
                            <Input
                              value={sending.note}
                              maxLength={500}
                              placeholder="Mis. resi JNE 0123…, diterima Pak Budi (satpam), email ke humas@…"
                              onChange={(e) => setSending({ ...sending, note: e.target.value })}
                            />
                          </div>
                          <div className="flex gap-2 sm:col-span-2">
                            <Button size="sm" onClick={saveSent} disabled={busy || !sending.sentAt}>
                              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                              Simpan
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setSending(null)}>
                              Batal
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {data.canManage && (
                <div className="space-y-2 rounded-md border border-dashed p-2">
                  <Label htmlFor="new-external" className="text-xs">
                    Tambah penerima luar (satu per baris)
                  </Label>
                  <textarea
                    id="new-external"
                    rows={2}
                    value={newExternal}
                    onChange={(e) => setNewExternal(e.target.value)}
                    placeholder={"Wali Kota Malang\nKepala LLDIKTI Wilayah VII"}
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  />
                  <Button size="sm" variant="outline" onClick={addExternal} disabled={busy || !newExternal.trim()}>
                    <Plus className="h-4 w-4" /> Tambahkan
                  </Button>
                </div>
              )}
            </section>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
