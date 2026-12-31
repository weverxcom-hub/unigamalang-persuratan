# Aturan Penomoran 2027 — panduan operasi

Rancangan: `docs/superpowers/specs/2026-11-13-aturan-penomoran-2027-design.md`.

## Ringkasan

Format baru dipasang dari halaman **Aturan Penomoran** (menu Super admin, `/dashboard/numbering-rule`). Selama tombol **Terapkan aturan baru** belum ditekan, aplikasi berjalan persis seperti sebelumnya.

Kode versi 2 (hasil diskusi BAU 9-12-2026, draf aturan `Dokumen Penomoran/Draf Aturan Penomoran UNIGA v2`): `nomor / [kode prodi /] jenis / unit / UNIGA / bulan / tahun`, mengikuti pola FEB.

| Penanda tangan | Template unit | Contoh |
|---|---|---|
| Rektor (SK, SE, MOU, PKS), Yayasan | `[SEQ]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]` (template di halaman) | `14/SK/UNIGA/I/2027`, `17/SK/YAS/I/2027` |
| WR, biro, lembaga, fakultas, unit pelaksana | `[UNIT_CODE]` diikuti `/UNIGA` | `3/ST/101/UNIGA/I/2027`, `127/ST/FEB/UNIGA/I/2027` |
| Prodi dan UPM (0xx) | kode prodi sesudah nomor, fakultas + UNIGA sesudah jenis | `11/011/SK/FEB/UNIGA/I/2027` |

**Aturan titik penandatangan (rapat BAU 11-12-2026).** Kode unit = unit yang menyiapkan surat; akhiran sesudah titik = pimpinan yang menandatangani: tanpa titik kepala unit sendiri, `.0` Rektor, `.1` WR I, `.2` WR II (`5/EKS/111.0/UNIGA/I/2027` = disiapkan BAU, ttd Rektor). Dipilih di kolom *Ditandatangani oleh* saat ambil nomor, disimpan di `Archive.signer`, dicetak oleh `signerUnitCode()` (`src/lib/signer.ts`). Akhiran memakai penghitung unit yang sama (1/EKS/111, 2/EKS/111.0, 3/EKS/111.2). Hanya untuk unit berpola `[UNIT_CODE]/UNIGA` (bukan UNIGA, YAS, prodi) dan baru muncul setelah aturan 2027 diterapkan. SK, SE, MOU ttd Rektor ditolak sebagai `.0`: memakai unit UNIGA. Surat INT tidak boleh `…/INT/UNIGA/…`. Belum diputuskan: PKS ikut SK/SE/MOU? (tambahkan ke `REKTOR_ROOT_ONLY`), surat a.n. Rektor ttd Warek pakai `.0` atau `.1`/`.2`, kode panitia ad hoc (usul 3xx), jenis Memo Dinas.

**Keputusan 12-12-2026 (Hari, untuk simulasi 14–31 Des; bisa ditinjau BAU sebelum 1 Jan).**
- Peringatan/Pernyataan/Perintah: `SPG` Surat Peringatan, `SP` Surat Pernyataan, `ST` Surat Tugas (pilihan 1 Lembar Keputusan A8; tidak ada perubahan katalog).
- PKS yang ditandatangani Rektor ikut SK, SE, MOU: nomor Rektor `…/PKS-TD/UNIGA/…` (bukan `111.0`). PKS ttd Dekan memakai kode fakultas. Kode: `REKTOR_ROOT_ONLY` di `signer.ts`.
- *a.n. Rektor* yang ditandatangani Wakil Rektor: akhiran Warek yang benar-benar tanda tangan (`.1`/`.2`), bukan `.0`.
- Memo Dinas = `INT` (alias `MEMO`), tidak ada jenis baru.
- Panitia sementara (wisuda dll.) tidak diberi kode unit (3xx tidak dibuat); suratnya memakai kode unit penanggung jawab (wisuda: BAAK `112`).
- Kontrak vendor tetap diberi nomor `PKS-MT`; nomor dari mitra dicatat di perihal/keterangan.
- Semua keputusan ini tidak mengubah daftar unit/jenis, jadi *Terapkan* tidak perlu diulang.

Template yang diketik di halaman adalah template Rektor; template unit lain diturunkan darinya (`unitTemplate()` di `catalog.ts`), jadi memilih bulan Romawi atau angka cukup sekali. Bentuk nomor bawaan Rektor: `[SEQ]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]` (bulan Romawi I–XII sebelum tahun; bulan ditambahkan 30-11-2026 atas saran rapat, diganti ke Romawi 05-12-2026 — usulan sementara, menunggu konfirmasi kampus). Bulan hanya tampilan: nomor urut tetap berjalan per tahun, tidak kembali ke 1 tiap bulan.

Saat diterapkan, dalam satu transaksi:

- 39 unit pada daftar baru dibuat atau disesuaikan: `UNIGA` (Rektor), `YAS`, `101` WR I, `102` WR II, `111` BAU, `112` BAAK, `121` LPPM, `122` BP3M, fakultas `FEB` `FTI` `FISB` `PPS`, prodi/UPM `011`–`049`, unit pelaksana `201`–`210`. Unit yang sudah ada dikenali dari kodenya, dari kode 2027 generasi pertama (`UNIGA.WR1` menjadi `101`, `UNIGA.FEB.AK` menjadi `011`), dari kode tanpa awalan, atau dari `FE` (menjadi `FEB`). Unit nonaktif yang cocok diaktifkan kembali.
- 15 jenis surat dibuat atau disesuaikan: SK, SE, ST, SKU, SKT, SP (Surat Pernyataan), SPG (Surat Peringatan, ditambahkan 11 Des), EKS, INT, BA, MOU-TD, MOU-KK, PKS-TD, PKS-KK, PKS-MT. `EDAR` menjadi `SE`, `SKET` menjadi `SKT`; `SP` lama (Surat Pengantar) menjadi `EKS` (atau `SD`/`UMUM` bila tidak ada), `ND` menjadi `INT`, `SPN` menjadi `SP`, `MOU`/`PKS` menjadi `MOU-TD`/`PKS-TD`.
- Template tiap unit pada daftar diganti sesuai kelompoknya (tabel di atas).
- Jenis surat yang dihapus (PER, SOP, PGM, SU/UND, SD, UMUM, ND, MEMO, SPR, SPN, SKET, EDAR, NTL, LAP, TS) dan unit yang dihapus (Publikasi, sisa P2K2/JPC) dinonaktifkan bila tidak terpakai sebagai pengganti. `SP` lama yang tidak bisa dipindah ke EKS diganti kodenya menjadi `SP-LAMA`. Halaman menampilkannya di bagian **Dinonaktifkan**. Surat yang sudah terbit tetap menyimpan kode lamanya; draf yang belum bernomor dengan jenis yang dinonaktifkan harus diganti jenisnya sebelum disetujui.
- Unit dan jenis surat lain yang tidak ada di daftar (misalnya fakultas lama FH, FT) tidak diubah. Halaman menampilkannya di bagian **Tidak disentuh**.

Yang tidak berubah: nomor yang sudah terbit, penghitung nomor (tetap per unit, per jenis surat, per tahun), akun, dan arsip.

Halaman selalu menampilkan pratinjau lebih dulu: kode mana yang dibuat, mana yang diubah dan dari kode apa, mana yang tetap. Periksa daftar itu sebelum menerapkan, terutama baris "Diubah dari …".

## Menyiapkan situs demo untuk presentasi

Situs demo memakai salinan database, sehingga produksi tidak tersentuh.

1. Di Neon, buat cabang (branch) dari database produksi. Catat `DATABASE_URL` (pooled) dan `DIRECT_URL` cabang itu.
2. Di Vercel, buat proyek baru dari repositori yang sama dengan cabang git yang memuat fitur ini. Isi variabel lingkungan seperti produksi, kecuali `DATABASE_URL` dan `DIRECT_URL` yang memakai nilai cabang Neon. Proses build menjalankan migrasi ke cabang itu, bukan ke produksi.
3. Pasang subdomain sementara ke proyek demo.
4. Masuk sebagai Super admin di situs demo, buka **Aturan Penomoran**, periksa pratinjau, lalu terapkan.
5. Buat satu nomor surat sebagai uji: form **Buat Nomor Surat** harus menampilkan pratinjau tanpa nol di depan dan nomor terbit dalam format baru.

Catatan: login Google/SSO dan pengiriman email terikat ke domain. Di situs demo, masuk dengan email dan kata sandi.

### Alternatif: database demo kosong berisi data contoh

Bila tidak ingin menyalin data produksi (data asli ikut tampil di layar presentasi), pakai database baru yang kosong. Build mengisinya sendiri:

1. Buat proyek Vercel terpisah untuk demo dari repositori yang sama.
2. Di proyek demo, buat database lewat Storage → Neon dan hubungkan ke proyek. Integrasi itu mengisi `DATABASE_URL` dan `DATABASE_URL_UNPOOLED`; build memakai `DATABASE_URL_UNPOOLED` sebagai `DIRECT_URL` bila `DIRECT_URL` tidak diisi.
3. Tambahkan variabel lingkungan di proyek demo:
   - `DEMO_SEED_CONFIRM` = `demo` (hanya di proyek demo, jangan di produksi)
   - `AUTH_SECRET` = string acak minimal 32 karakter, misalnya hasil `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `TZ` = `Asia/Jakarta`, `REGISTRATION_DISABLED` = `true`
4. Deploy. Karena `DEMO_SEED_CONFIRM=demo`, perintah build di `vercel.json` menjalankan `npm run db:seed-demo` setelah migrasi:
   - membuat 7 unit lama, 6 jenis surat lama, akun super admin dan admin contoh,
   - mengimpor 325 SK lama untuk pencarian publik,
   - menerbitkan 4 surat format sekarang (`001/ST/UNIGA/XI/2026`),
   - menerapkan aturan baru seperti tombol Terapkan,
   - membuat akun admin WR1, WR2, BAU, FEB, Prodi Manajemen, dan staf FEB,
   - menerbitkan 10 surat format baru (`1/UNIGA.WR1/ST/XI/2026`, `1/UNIGA.WR2/ST/XI/2026`, ...).
5. Buka log build pertama dan cari baris "Demo password (generated, only shown once". Itu kata sandi `superadmin@unigamalang.ac.id`, dan semua akun demo memakai kata sandi yang sama. Simpan; build berikutnya tidak menampilkannya lagi dengan benar.

`db:seed-demo` menolak jalan bila database berisi lebih dari 50 surat yang bukan surat contoh, sehingga tidak bisa tidak sengaja mengisi data produksi. Menjalankannya ulang tidak menambah apa pun. Bisa juga dijalankan dari komputer: `DEMO_SEED_CONFIRM=demo npm run db:seed-demo` dengan `DATABASE_URL`/`DIRECT_URL` mengarah ke database demo.

Tahun pada nomor mengikuti tanggal hari ini, jadi demo bulan Desember menampilkan `/2026`. Mulai 1 Januari nomor kembali ke 1 dengan `/2027`.

Setelah menekan Terapkan, daftar unit dan jenis surat di beberapa halaman bisa tertinggal sampai dua menit karena tersimpan di cache peramban. Muat ulang halaman bila unit baru belum muncul.

## Status produksi (31 Des 2026) — baca dulu

- **Aturan 2027 SUDAH diterapkan di produksi pada 11 Des 2026** (untuk masa simulasi; `NumberingPolicy.appliedAt`). **Jangan tekan *Terapkan* lagi.** Langkah "Go-live" di bawah adalah catatan riwayat.
- Per 30 Des belum ada `NumberingSequence` maupun nomor tahun 2027, jadi pada 1 Januari 2027 nomor urut otomatis mulai dari 1.
- Rollout: Tahap I mulai 4 Jan 2027 hanya BAU (unit `UNIGA` untuk SK/SE/MoU/PKS Rektor dan `111`); unit lain menomori manual dengan format yang sama dan bergabung bergelombang mulai Februari. Saat bergabung, Super Admin melanjutkan penghitung dari nomor terakhir buku agenda per jenis surat (*Atur No.*).

## Go-live (riwayat — sudah dilakukan lebih awal, 11 Des 2026)

1 Januari 2027 jatuh pada hari Jumat; hari kerja pertama Senin 4 Januari. Lakukan antara 1 dan 3 Januari, sebelum ada nomor 2027 yang terbit.

1. Pastikan versi aplikasi yang memuat fitur ini sudah terpasang di produksi. Pemasangannya hanya menambah tabel `NumberingPolicy` dan tidak mengubah perilaku.
2. Buat cabang Neon dari produksi sebagai cadangan.
3. Buka **Aturan Penomoran**, periksa pratinjau, terapkan.
4. Periksa bagian **Tidak disentuh**. Unit lama yang sudah tidak dipakai bisa dinonaktifkan dari halaman Unit; yang masih dipakai dengan format lama (misalnya Yayasan) dibiarkan.
5. Pindahkan akun ke unit barunya dari halaman Akun Pengguna. Kode unit = penanda tangan: akun BAU yang memberi nomor surat Rektor dan a.n. Rektor **tetap di unit `UNIGA`**; untuk surat Kepala BAU sendiri buat akun di unit `111`. Akun Wakil Rektor I dan II pindah ke `101` dan `102` (hanya untuk surat yang mereka tandatangani sendiri). Begitu juga akun yang unit lamanya masuk daftar **Tidak disentuh** atau **Dinonaktifkan**.
6. Buat satu nomor uji, lalu batalkan nomor itu dengan alasan "uji go-live".

Bila penerapan dilakukan sebelum pergantian tahun, nomor Desember 2026 ikut memakai kode dan template baru. Karena itu lakukan setelah 31 Desember.

Tidak ada tombol pembatalan. Bila hasilnya keliru, pulihkan dari cabang cadangan pada langkah 2.

## Bila format baru ditolak

- Tidak melakukan apa-apa: aplikasi tetap dengan penomoran sekarang.
- Atau menerapkan dengan template lama, `[NO]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]`. Unit Rektor tetap seperti sekarang (`012/ST/UNIGA/I/2027`); unit lain mendapat `/UNIGA` sesudah kodenya (`012/ST/101/UNIGA/I/2027`). Ketik template itu di halaman sebelum menerapkan.

## Yang belum termasuk

- Nomor sisipan otomatis (`57.1`). Sisipan masih memakai cara sekarang: nomor diisi admin, alasan wajib.
- Mengambil beberapa nomor sekaligus untuk SK serangkaian.
- Kode prodi pada surat Dekan dengan penghitung fakultas (`11/011/SK/FEB/UNIGA`, nomor 11 dari buku FEB). Sekarang kode prodi datang dari unit prodi, jadi penghitungnya per prodi; rancangan penghitung gabungan ada di PR #66.
- Surat rahasia (R/SR).
- Bentuk "Nomor X Tahun Y" untuk Peraturan Rektor dan Surat Edaran. Keduanya bernomor seperti jenis lain, misalnya `2/SE/UNIGA/I/2027`.
- Pembatasan jenis surat per jenjang unit (misalnya SK hanya untuk Rektor dan Dekan). Semua jenis baru tersedia untuk semua unit.
