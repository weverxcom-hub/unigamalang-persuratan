# 2026-12-06 — Stabilitas produksi (tahun pertama tanpa biaya)

Keputusan BAU: tahun pertama berjalan dengan paket gratis (Vercel Hobby, Neon Free, Resend Free); anggaran diajukan setelah setahun lancar.

## Dikerjakan

- Cadangan manual database produksi: branch Neon `cadangan-2026-12-06` (Expires: Never), isi diverifikasi (16 tabel, 17 migrasi).
- `GET /api/health` (tanpa DB) dan `?db=1` (dengan `SELECT 1`, dibatasi 10/menit per IP). Uji: `__tests__/health.test.ts`.
- Sentry server + browser + `global-error.tsx`, mati tanpa DSN. Pengumpulan data Sentry 11 dimatikan (cookie, header, body, query, data DB, variabel lokal, breadcrumb konsol). Prisma `errorFormat: "minimal"` di luar dev.
- Workflow cadangan harian `.github/workflows/backup-db.yml` (pg_dump 17 → gpg AES-256 → artefak 30 hari). Panduan: `docs/CADANGAN-DATABASE.md`.
- Uji integrasi nomor serentak `__tests__/numbering-concurrency.test.ts`.

## Terverifikasi

- Uji beban baca di demo: 300 permintaan/30 serentak dan 1.000/100 serentak, 0 gagal; p95 0,23–0,76 dtk saat hangat, ±2,7 dtk saat database bangun.
- Uji nomor serentak di Postgres lokal sekali pakai: 2 gelombang × 50 paralel → nomor 1–100, tanpa ganda/bolong/error. Uji mutasi (alokasi dibuat tidak atomik) → 45 gagal, jadi ujinya bermakna.
- Sentry dengan DSN palsu ke penangkap lokal: event hanya memuat method + URL tanpa query; cookie sesi dan kata kunci tidak terkirim; 0 breadcrumb.
- gpg simetris: enkripsi → dekripsi berhasil, sandi salah ditolak.
- vitest 209 lulus (+2 dilewati tanpa DB), tsc bersih, eslint 0 error, next build lulus.

## Sesudah merge (PR #62)

- Secret cadangan diisi; run pertama `backup-db.yml` (workflow_dispatch) berhasil: pg_dump 17, 16 tabel berisi data, 100 KB → 55 KB terenkripsi, artefak 30 hari. Pemulihan dari artefak belum diuji.
- Sentry: organisasi `unigamalang` (EU), DSN di Vercel produksi (`SENTRY_DSN` secret, `NEXT_PUBLIC_SENTRY_DSN` config), produksi di-redeploy. Error uji dari browser di `/publik/sk` diterima Sentry (JAVASCRIPT-NEXTJS-1).
- UptimeRobot: monitor halaman utama produksi sudah ada sejak ±Sep 2026 (5 menit, 100%); tidak diubah.

## Lanjutan (6 Des 2026, siang)

- Compute Neon produksi dibatasi 0,25 CU (autoscaling 0,25–0,25) atas persetujuan BAU. Situs dicek sesudahnya: database bangun ±1,3 dtk, lalu 2–3 ms; `/api/publik/sk` 200.
- Batas login per IP: sebelumnya 10 percobaan per IP per 15 menit, termasuk login yang berhasil, sehingga jaringan kampus (satu IP NAT) bisa mengunci orang ke-11 saat pelatihan. Kini hanya login gagal yang dihitung per IP (50 per 15 menit); batas 10 per akun tetap. Tes `__tests__/login-rate-limit.test.ts` gagal pada kode lama (429 untuk orang ke-11) dan lulus pada kode baru. Belum diuji dari jaringan kampus sungguhan.

## Belum diuji / menunggu

- `npm audit`: 25 temuan (1 critical `cross-spawn`, dev tooling) — sudah ada di `main` sebelum perubahan ini, belum ditangani.
