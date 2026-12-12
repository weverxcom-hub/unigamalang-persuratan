# Kebutuhan Sistem dan Rancangan Uji Black Box — Persuratan UNIGA

Versi 11 Desember 2026. Disusun dari panduan di aplikasi (`src/components/panduan/`), `docs/REVERSE-PRD.md`, `docs/ATURAN-PENOMORAN-2027.md`, notulen rapat BAU 9 dan 11 Desember 2026, serta tampilan aplikasi. Dokumen ini menggantikan `docs/PROMPT-UJI-SISTEM.md` (akun dan format nomor di sana sudah usang).

Hasil yang diharapkan pada setiap kasus uji diambil dari dokumen-dokumen tersebut, tidak dari kode. Bila dokumen dan perilaku aplikasi berbeda, perbedaannya dicatat sebagai temuan "perlu keputusan".

## 1. Aktor

| Aktor | Akun demo | Lingkup |
|---|---|---|
| Super Admin | superadmin@ | Semua unit, data induk, aturan penomoran, tiket, audit |
| Admin Unit | admin.bau@ (111), admin.wr1@ (101), admin.wr2@ (102), admin.feb@ (FEB), admin.feb.mn@ (012) | Unitnya sendiri |
| Staf | staf.feb@ (FEB) | Mengajukan draf, unitnya sendiri |
| Publik | tanpa login | Panduan dan pencarian SK publik |

## 2. Kebutuhan fungsional (KF)

| ID | Kebutuhan | Kriteria terima |
|---|---|---|
| KF-01 | Masuk dan keluar | Hanya email @unigamalang.ac.id; salah sandi ditolak dengan pesan yang sama untuk email terdaftar/tidak; halaman dasbor wajib login; keluar mengakhiri sesi. |
| KF-02 | Penomoran surat keluar | Nomor otomatis `n/JENIS/UNIT/UNIGA/BULAN/TAHUN`; urutan per unit + jenis + tahun; pratinjau = nomor yang diberikan; permintaan serentak tetap unik dan berurutan; sisipan `n.1` dengan alasan ≥ 5 huruf tidak memajukan urutan; nomor tidak pernah dipakai ulang; batas isian: perihal ≥ 3, tujuan ≥ 2, penerima luar ≤ 30 (nama ≥ 2). |
| KF-03 | Titik penanda tangan (rapat 11 Des) | 111.0 Rektor, 111.1 WR I, 111.2 WR II, satu penghitung dengan 111; SK/SE/MOU/PKS yang ditandatangani Rektor ditolak (harus nomor /UNIGA/); pilihan hanya untuk unit pola `[UNIT]/UNIGA` (bukan prodi); surat masuk selalu UNIT. |
| KF-04 | Draf staf | Staf mengajukan draf tanpa nomor (Menunggu Persetujuan); hanya Admin unit itu/Super Admin yang menyetujui; draf yang ditolak hilang tanpa memakai nomor; staf hanya melihat surat unitnya dan surat untuk unitnya. |
| KF-05 | Bukti surat | Hanya PDF/gambar; unggah mengubah status menjadi Terbit; hanya unit pemilik yang mengunggah dan membuka berkas. |
| KF-06 | Pembatalan (VOID) | Alasan ≥ 5 huruf; hanya surat Menunggu Bukti/Melewati Batas; Staf tidak boleh; surat batal tidak bisa diberi bukti; nomornya tidak dipakai ulang. |
| KF-07 | Pengiriman (rapat 11 Des) | Penerima di UNIGA menekan Sudah diterima setelah Terbit (tanggal + nama tercatat, sekali saja); penerima luar dicatat terkirim (cara, tanggal ≤ hari ini, keterangan) hanya oleh unit penerbit setelah Terbit; yang sudah terkirim tidak bisa dihapus; filter "belum terkirim/belum diterima"; tidak berlaku untuk surat masuk. |
| KF-08 | Disposisi | Hanya admin yang membuat; instruksi ≥ 3 huruf dan penerima wajib; penerima melihatnya di kotak masuk dan membuka suratnya; hanya penerima yang mengubah status. |
| KF-09 | Surat masuk | Wajib pengirim dan nomor asli; nomor sama ditolak (409); menurut panduan hanya Admin/Super Admin. |
| KF-10 | Data induk, laporan, ekspor | Akun/unit/jenis surat/aturan/nomor urut hanya Super Admin; validasi isian; ekspor CSV/XLSX dibatasi unit sendiri untuk non-Super Admin. |
| KF-11 | Tiket bantuan | Judul ≥ 5, deskripsi ≥ 10; pelapor hanya melihat tiketnya; Super Admin melihat semua. |
| KF-12 | Pencarian SK publik | Tanpa login, tanpa data sensitif (berkas, email). |
| KF-13 | Panduan | Dapat dibuka publik dan di dasbor, memuat aturan terbaru. |

## 3. Kebutuhan non-fungsional (KNF)

| ID | Kebutuhan | Kriteria terima |
|---|---|---|
| KNF-01 | Keamanan | Cookie palsu ditolak; Origin asing ditolak (CSRF); header HSTS, nosniff, anti-iframe, referrer-policy; cron butuh token; login gagal berulang dibatasi; isi HTML/skrip ditampilkan sebagai teks (XSS); sesi yang sudah keluar tidak bisa dipakai lagi. |
| KNF-02 | Otorisasi dan isolasi data | Matriks peran × aksi sesuai tabel "Peran dan hak akses" di panduan; tidak bisa membuka data unit lain dengan menebak ID (IDOR). |
| KNF-03 | Ketahanan masukan | Masukan rusak/tidak dikenal dijawab 4xx dengan pesan Indonesia, bukan 500 atau jejak teknis; parameter halaman dinormalkan; metode HTTP salah 405. |
| KNF-04 | Kinerja | Daftar arsip 50 baris: median < 1,5 detik. |
| KNF-05 | Ketersediaan | `/api/health` 200 < 1 detik. |
| KNF-06 | Kegunaan | Semua halaman tampil tanpa galat/error konsol; di HP 390 px tidak ada geser horizontal. |

## 4. Rancangan kasus uji

| Modul | KF/KNF | Teknik | Jumlah kasus |
|---|---|---|---|
| Autentikasi | KF-01, KNF-01 | partisi ekuivalen, nilai batas, transisi sesi, keamanan | 18 |
| Hak akses | KNF-02, KF-10 | matriks peran × aksi (API dan halaman) | 33 + 14 halaman UI |
| Penomoran | KF-02 | partisi ekuivalen, nilai batas, konkurensi, transisi penghitung | 26 |
| Penanda tangan | KF-03 | tabel keputusan (jenis × penanda tangan × unit) | 11 + 2 UI |
| Draf staf | KF-04 | transisi status, matriks peran, IDOR | 9 |
| Bukti & VOID | KF-05, KF-06 | transisi status, nilai batas | 12 |
| Visibilitas | KNF-02 | IDOR | 4 |
| Pengiriman | KF-07 | transisi status, nilai batas, matriks peran | 16 + 2 UI |
| Surat masuk & disposisi | KF-08, KF-09 | partisi ekuivalen, nilai batas, transisi status | 14 |
| Tiket | KF-11 | nilai batas, IDOR | 5 |
| Laporan & ekspor | KF-10 | partisi ekuivalen, keamanan | 5 |
| Publik & NFR | KF-12, KNF-01..05 | keamanan, kinerja, nilai batas | 11 |
| Tampilan | KNF-06, KF-13 | uji asap halaman per peran, HP 390 px, XSS | ±60 |

Skrip: `uji/blackbox-api.mjs`, `uji/blackbox-ui.mjs` (lihat `uji/README.md`). Hasil tiap putaran: `logs/` dan laporan XLSX di folder catatan proyek.

## 5. Di luar cakupan putaran ini

Email (demo tanpa layanan email), unggah ke Google Drive (demo memakai simpanan sementara), SSO dan login Google, cron pengingat pengiriman (butuh waktu 2–3 hari), Arsip Lama (unggah berkas), penerapan aturan 2027 (tombol Terapkan), uji beban besar.
