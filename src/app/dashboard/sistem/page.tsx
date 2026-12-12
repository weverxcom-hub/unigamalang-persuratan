import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSystemStatus, usageLevel, type UsageLevel } from "@/lib/system-status";

export const dynamic = "force-dynamic";

const LEVEL_STYLE: Record<UsageLevel, { bar: string; text: string; label: string }> = {
  aman: { bar: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400", label: "Aman" },
  waspada: { bar: "bg-amber-500", text: "text-amber-700 dark:text-amber-400", label: "Waspada" },
  bahaya: { bar: "bg-orange-600", text: "text-orange-700 dark:text-orange-400", label: "Hampir habis" },
  habis: { bar: "bg-red-600", text: "text-red-700 dark:text-red-400", label: "Habis" },
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Menunggu persetujuan",
  PENDING_PROOF: "Menunggu bukti",
  ISSUED: "Terbit",
  OVERDUE: "Terlambat",
  VOID: "Dibatalkan",
};

const fmt = (n: number) => n.toLocaleString("id-ID");
const mb = (bytes: number) => `${(bytes / 1048576).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;

function Meter({ label, used, limit, unit = "", note }: { label: string; used: number; limit: number; unit?: string; note?: string }) {
  const level = usageLevel(used, limit);
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const s = LEVEL_STYLE[level];
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className={`text-xs font-semibold ${s.text}`}>{s.label}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full ${s.bar}`} style={{ width: `${Math.max(pct, used > 0 ? 2 : 0)}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        {fmt(Math.round(used * 10) / 10)}
        {unit} dari {fmt(limit)}
        {unit} ({pct}%){note ? ` · ${note}` : ""}
      </p>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{typeof value === "number" ? fmt(value) : value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default async function SystemMonitorPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/dashboard");

  const s = await getSystemStatus();
  const maxDaily = Math.max(1, ...s.daily.map((d) => Math.max(d.letters, d.emails)));
  const generated = new Date(s.generatedAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pemantauan Sistem</h1>
        <p className="text-sm text-muted-foreground">
          Seberapa dekat aplikasi dengan batas paket gratis (Vercel, database Neon, email Resend) dan aktivitas terbaru.
          Data per {generated} WIB; muat ulang halaman untuk memperbarui.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ringkasan</CardTitle>
          <CardDescription>Hal yang perlu ditindaklanjuti.</CardDescription>
        </CardHeader>
        <CardContent>
          {s.warnings.length === 0 ? (
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Semua aman. Tidak ada batas yang mendekati habis.</p>
          ) : (
            <ul className="space-y-2">
              {s.warnings.map((w, i) => (
                <li key={i} className="flex gap-2 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${LEVEL_STYLE[w.level].bar}`} aria-hidden />
                  <span>
                    <span className={`font-semibold ${LEVEL_STYLE[w.level].text}`}>{LEVEL_STYLE[w.level].label}:</span> {w.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Email (Resend)</CardTitle>
            <CardDescription>
              Paket gratis: {fmt(s.limits.emailPerDay)} email/hari dan {fmt(s.limits.emailPerMonth)}/bulan. Bila habis,
              notifikasi tidak terkirim, tetapi aplikasi tetap berjalan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!s.email.configured ? (
              <p className="text-sm text-amber-700 dark:text-amber-400">Email belum dikonfigurasi (RESEND_API_KEY kosong).</p>
            ) : (
              <>
                <Meter label="Hari ini" used={s.email.today} limit={s.limits.emailPerDay} />
                <Meter
                  label="Bulan ini"
                  used={s.email.month}
                  limit={s.limits.emailPerMonth}
                  note={`perkiraan akhir bulan ${fmt(s.email.projectedMonth)}`}
                />
                <p className="text-xs text-muted-foreground">
                  Gagal bulan ini: {fmt(s.email.failedMonth)}
                  {s.email.quotaErrorsMonth > 0 && ` (${fmt(s.email.quotaErrorsMonth)} karena batas kiriman)`}
                  {s.email.lastError &&
                    ` · gagal terakhir ${new Date(s.email.lastError.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" })} (${s.email.lastError.error ?? "?"})`}
                </p>
                {s.email.byKind.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Jenis bulan ini: {s.email.byKind.map((k) => `${k.kind} ${fmt(k.count)}`).join(" · ")}
                  </p>
                )}
              </>
            )}
            <p className="text-xs text-muted-foreground">Penghitungan email dimulai 12 Desember 2026.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Database (Neon)</CardTitle>
            <CardDescription>
              Paket gratis: penyimpanan {fmt(s.limits.dbStorageMb)} MB dan {fmt(s.limits.computeHours)} jam komputasi per bulan.
              Bila jam komputasi habis, situs berhenti sampai bulan berikutnya.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Meter label="Ukuran database" used={s.db.bytes / 1048576} limit={s.limits.dbStorageMb} unit=" MB" />
            {s.neon.usage ? (
              <Meter
                label="Jam komputasi bulan ini"
                used={s.neon.usage.computeHours}
                limit={s.limits.computeHours}
                unit=" jam"
                note={`aktif ${fmt(Math.round(s.neon.usage.activeHours))} jam`}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                {s.neon.status === "error"
                  ? "Jam komputasi tidak bisa dibaca dari API Neon (periksa NEON_API_KEY dan NEON_PROJECT_ID)."
                  : "Jam komputasi belum tampil: isi NEON_API_KEY dan NEON_PROJECT_ID di pengaturan Vercel untuk menghubungkan API Neon."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Waktu respons database" value={`${s.db.latencyMs} ms`} hint="normal < 50 ms; 1–2 dtk saat bangun tidur" />
              <Stat label="Koneksi aktif" value={s.db.connections} />
            </div>
            <p className="text-xs text-muted-foreground">Ukuran saat ini {mb(s.db.bytes)}.</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Aktivitas surat</CardTitle>
            <CardDescription>Surat yang dibuat (tidak termasuk yang dihapus).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Hari ini" value={s.letters.today} />
              <Stat label="7 hari" value={s.letters.week} />
              <Stat label="Bulan ini" value={s.letters.month} />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {Object.entries(STATUS_LABEL).map(([k, label]) => (
                <span key={k}>
                  {label}: <span className="font-semibold tabular-nums">{fmt(s.letters.status[k] ?? 0)}</span>
                </span>
              ))}
            </div>
            {s.letters.byUnitMonth.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Unit paling aktif bulan ini</p>
                <ul className="space-y-1 text-sm">
                  {s.letters.byUnitMonth.map((u) => (
                    <li key={u.code} className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        <code className="text-xs">{u.code}</code> {u.name}
                      </span>
                      <span className="tabular-nums">{fmt(u.count)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pengguna, berkas, laporan</CardTitle>
            <CardDescription>Bukti disimpan di Google Drive bersama kampus.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Stat label="Akun aktif" value={s.users.active} />
            <Stat label="Masuk dalam 7 hari" value={s.users.loggedInWeek} hint="akun berbeda" />
            <Stat label="Gagal masuk 24 jam" value={s.users.failedLogins24h} />
            <Stat label="Tiket laporan terbuka" value={s.openTickets} />
            <Stat label="Bukti diunggah hari ini" value={s.drive.uploadsToday} />
            <Stat label="Bukti diunggah bulan ini" value={s.drive.uploadsMonth} hint={s.drive.configured ? "Drive terhubung" : "Drive belum dikonfigurasi"} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>14 hari terakhir</CardTitle>
          <CardDescription>Surat dibuat dan email terkirim per hari.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex h-40 items-end gap-1 sm:gap-2" role="img" aria-label="Grafik surat dan email per hari">
            {s.daily.map((d) => (
              <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex h-32 w-full items-end justify-center gap-0.5">
                  <div className="w-1/2 rounded-t bg-primary" style={{ height: `${(d.letters / maxDaily) * 100}%` }} title={`${d.day}: ${d.letters} surat`} />
                  <div className="w-1/2 rounded-t bg-amber-500" style={{ height: `${(d.emails / maxDaily) * 100}%` }} title={`${d.day}: ${d.emails} email`} />
                </div>
                <span className="text-[10px] text-muted-foreground">{d.day.slice(8)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-primary" /> Surat</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-amber-500" /> Email</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Yang tidak terlihat di sini</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>Kuota Vercel (paket Hobby) hanya terlihat di dasbor Vercel. Uji beban 11 Des: aman sampai 250 pengguna bersamaan.</p>
          <p>Batas paket bisa disesuaikan lewat EMAIL_DAILY_LIMIT, EMAIL_MONTHLY_LIMIT, NEON_STORAGE_LIMIT_MB, NEON_COMPUTE_LIMIT_HOURS.</p>
        </CardContent>
      </Card>
    </div>
  );
}
