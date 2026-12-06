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

## Belum diuji / menunggu

- Workflow cadangan belum pernah jalan: menunggu secret `BACKUP_DATABASE_URL` dan `BACKUP_PASSPHRASE`. `pg_dump` tidak tersedia di komputer BAU, jadi langkah dump hanya teruji saat workflow pertama kali dijalankan.
- Sentry dan UptimeRobot menunggu akun (dibuat BAU dengan email institusi).
- Batas compute Neon 0,25 CU belum diatur (perlu persetujuan, pengaturan akun).
- `npm audit`: 25 temuan (1 critical `cross-spawn`, dev tooling) — sudah ada di `main` sebelum perubahan ini, belum ditangani.
