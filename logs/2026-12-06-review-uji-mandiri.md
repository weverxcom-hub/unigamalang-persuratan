# 6 Desember 2026 — Review kode menyeluruh dan uji mandiri

Permintaan BAU: periksa ulang seluruh aplikasi dan uji sendiri sebelum rapat dengan pihak kampus.

## Review kode (`src/`, skill code-review tingkat xhigh)

15 temuan. Diperbaiki di branch `fix/temuan-review-des`:

1. **Persetujuan draf staf menimpa nomor manual.** Surat masuk (nomor pengirim) atau sisipan yang diajukan staf diganti nomor urut baru saat disetujui, dan penghitung ikut maju. Kini hanya draf `DRAF-…` yang diberi nomor (`src/lib/approval.ts`).
2. **Draf yang sudah ada berkasnya disetujui jadi "Menunggu Bukti".** Kini langsung Terbit.
3. **Draf yang disetujui bisa langsung ditandai "Melewati Batas".** Cron menghitung 14 hari dari waktu pengajuan; kini juga mensyaratkan 14 hari sejak perubahan terakhir (persetujuan).
4. **Login SSO membuat akun baru walau pendaftaran ditutup**, lalu akun itu bisa memilih unit mana pun lewat `/setup-unit`. SSO aktif di produksi (gateway `unigamalang-sso`). Kini dengan `REGISTRATION_DISABLED=true` SSO hanya untuk akun yang sudah ada.
5. Penerima disposisi dari unit lain menerima tautan/isi berkas bukti lewat `GET /api/archives/[id]`; kini dikosongkan bila `canViewProof` menolak.
6. Batas tahun memakai UTC, padahal nomor memakai tahun WIB (daftar arsip, ekspor, cetak, dasbor, penghitung, SK publik). Kini `jakartaYearRange()`. Draf yang disetujui mendapat tanggal persetujuan (bulan/tahun nomor ikut saat itu).
7. Tanggal/tenggat salah format menghasilkan error 500; kini 400.
8. Kode `DRAF-…` tampil di ekspor, cetak, laporan, email dan kotak disposisi; kini "Menunggu nomor".
9. Pencarian SK publik tanpa batas; kini 60 permintaan/menit per IP.
10. Tanggal bawaan formulir "Catat surat" dan nama berkas ekspor memakai tanggal UTC; kini tanggal WIB.

Belum diubah (perlu keputusan BAU):
- Admin unit bisa menghapus surat yang sudah Terbit, dan berkas bukti di Drive ikut terhapus permanen (bukan ke tempat sampah). Pembuat surat (staf) juga bisa mengganti bukti surat Terbit dan berkas lamanya terhapus.
- Semua SK/SE yang Terbit lewat aplikasi otomatis muncul di pencarian publik — tidak ada tanda "rahasia" untuk SK kepegawaian/disiplin.
- `gdriveFileId` dari peramban tidak dicek berada di folder aplikasi (perlu tahu ID berkas untuk disalahgunakan).
- Catatan audit beberapa perubahan akun/penghitung belum dalam transaksi yang sama.

## Uji mandiri

- **Lokal** (database Postgres sementara, `next build` + `next start`, data contoh seed): 62/62 skenario lulus — login 4 peran, semua halaman dasbor, buat nomor = pratinjau, berurutan, sisipan, nomor kembar 409, VOID, alur staf (ajukan/tolak/setujui tanpa nomor bolong), regresi temuan 1–3, batas akses antar unit, disposisi, tembusan, ekspor CSV/Excel, cetak, 20 nomor serentak (1..20 unik), cron terlambat, API tanpa login 401, lintas-asal 403, batas SK publik, cek kesehatan.
  - Uji tes yang gagal pertama kali adalah kesalahan skrip uji (isian tujuan 1 huruf, IP berubah tiap permintaan, tembusan memang boleh terlihat), bukan aplikasi.
- **Unit test**: 223 lulus (+ `approval.test.ts`, `timezone.test.ts`), `tsc` dan eslint bersih.
- **Produksi & demo dari luar** (tanpa login): header keamanan lengkap, API tertutup 401, pendaftaran 403, lintas-asal 403, `/api/health?db=1` ok, halaman 0,2–0,5 dtk, sertifikat HTTPS berlaku sampai 8 Feb 2027. Belum ada header Content-Security-Policy.

## Belum diuji

- Unggah berkas ke Google Drive dan login Google/SSO (butuh kredensial produksi; tidak diuji lokal).
- Perbaikan ini belum di produksi sampai disetujui BAU.
