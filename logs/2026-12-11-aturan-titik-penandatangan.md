# 2026-12-11 — Aturan titik penandatangan

Permintaan Hari setelah rapat BAU 11 Des: kode unit = unit yang menyiapkan surat, akhiran titik = pimpinan yang menandatangani (.0 Rektor, .1 WR I, .2 WR II, tanpa titik = kepala unit). Nomor urut satu urutan per unit+jenis+tahun (melanjutkan, tidak reset).

## Yang diubah
- `prisma`: enum `Signer` (UNIT/REKTOR/WR1/WR2) + kolom `Archive.signer` default UNIT (migrasi `20261211000000_archive_signer`, tambah kolom saja).
- `src/lib/signer.ts` (baru, murni): opsi, akhiran, validasi. Hanya unit berpola `[UNIT_CODE]/UNIGA` (setelah Terapkan); WR1 tidak ditawarkan di unit 101 (WR2 di 102); SK/SE/MOU ttd Rektor ditolak (pakai UNIGA).
- `allocateNextNumber(..., signer)`: akhiran di kode unit, penghitung tetap sama; menolak akhiran bila template unit bukan pola 2027.
- POST `/api/archives` (field `signer`, hanya OUTGOING, divalidasi), PATCH persetujuan draf memakai `signer` tersimpan, tanda terima menampilkan "Ditandatangani".
- Formulir ambil nomor: pilihan "Ditandatangani oleh" (muncul hanya bila berlaku), pratinjau & sisipan ikut akhiran.
- Contoh nomor (`examples.ts`): surat Rektor non-SK/SE/MOU kini `111.0`, `122.0`; contoh WR `112.1`, `111.2`; contoh a.n. Rektor dihapus (belum diputuskan). Panduan, sinonim cari (ttd, rektor, warek, titik), runbook diperbarui.
- Tes: `__tests__/signer.test.ts` (6), tes contoh disesuaikan.

## Diverifikasi
- vitest 250 lulus, tsc, eslint bersih. `next build` lokal gagal kehabisan memori (server) → build diuji di deploy demo.

## Belum
- PKS ikut aturan SK/SE/MOU? a.n. Rektor ttd Warek? Kode panitia 3xx, jenis Memo Dinas — menunggu keputusan.
- Aplikasi tidak memblokir unit UNIGA mengambil EKS/INT (aturan rapat "INT tidak boleh UNIGA saja" baru di panduan).
