# 11 Des 2026 (malam) — Surat Peringatan (SPG) dan panduan yang mudah dipakai

## Surat Peringatan
- Jenis baru `SPG` (Surat Peringatan) di `LETTER_TYPES_2027`, atas permintaan Hari. Bukan `SP` (sudah Surat Pernyataan) dan bukan `SPR` (dulu Surat Perintah, ada di daftar kode pensiun). Tingkat I/II/III ditulis di perihal, bukan di kode.
- Panduan bagian 7: kartu SPG (5 contoh), langkah "menegur/memperingatkan → SPG" di cara memilih kode, baris "Surat teguran, SP1/SP2/SP3 → SPG".
- Produksi: SPG ikut dibuat saat Terapkan (1–3 Jan). Demo sudah diterapkan sebelumnya → SPG belum ada di demo sampai aturan diterapkan ulang.
- Tes katalog/plan/apply disesuaikan ke 15 jenis.

## Panduan untuk pengguna awam
- `src/components/panduan/panduan-tools.tsx` (client): kotak cari menempel di atas (cari di semua elemen `data-cari`, sinonim kata sehari-hari: telat, lupa password, teguran, …), tombol ukuran huruf A / A+ / A++ (disimpan di localStorage), tombol melayang "Bantuan" (ketik pertanyaan + 10 pertanyaan umum + "Masih bingung?") dan "↑ Daftar isi".
- Daftar isi baru (`#daftar-isi`): kotak "Saya ingin…", kartu bernomor dengan keterangan dan sub-tautan (kode jenis per kode, Admin Unit a–j, Super Admin a–e, contoh per kelompok).
- Setiap bagian ditutup tombol "↑ Kembali ke daftar isi"; kartu kode jenis punya "↑ Kembali ke daftar 15 kode". Anchor baru: `#admin-buat`, `#sisipan`, `#batalkan`, `#surat-masuk`, `#pilih-kode`, `#nama-surat`, `#jenis-SPG`, `#masalah-1…`, dst.
- Huruf dasar dinaikkan ke 15–16 px, judul bagian lebih besar.
- Dicek di dev lokal (1280 px dan 390 px, Playwright): pencarian "peringatan" → SPG, "telat" → sisipan, "salah ambil nomor" → Membatalkan nomor; Enter langsung menuju hasil; panel Bantuan menuju anchor; tidak ada error JS. vitest 243 lulus, tsc, eslint bersih.
