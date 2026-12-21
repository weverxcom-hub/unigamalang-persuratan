# Rancangan: Kode Klasifikasi pada nomor surat

Tanggal: 9 Desember 2026 · Status: **rancangan, menunggu keputusan BAU/FEB** · Belum ada kode yang diubah.

## Latar belakang

Praktik FEB (diskusi Pak Hari dengan FEB, Desember 2026):

| Jenis | Praktik FEB sekarang | Keterangan |
|---|---|---|
| Surat Tugas | `127/ST/FEB/UNIGA/XI/2026` | tanpa kode tambahan |
| SK Mengajar dosen Akuntansi | `11.011/SK/FEB/UNIGA/XI/2026` | `.011` = kode prodi Akuntansi; `.012`/`.013` prodi lain (belum pasti yang mana) |
| Surat Keterangan | `126/FEB/UNIGA/XI/2026` | tanpa kode jenis |

Sikap Pak Hari (9 Des): kode internal seperti `011` **tetap perlu** (sama seperti kode klasifikasi di pemerintahan), tetapi dipisah **garis miring**, bukan titik, karena titik dipakai untuk nomor sisipan/mundur:

- biasa: `11/011/SK/FEB/UNIGA/XI/2026`
- sisipan: `11.2/011/SK/FEB/UNIGA/XI/2026`

Aplikasi sekarang belum punya tempat untuk kode ini: nomor hanya disusun dari nomor urut, kode unit, kode jenis, bulan, dan tahun (`src/lib/format.ts`).

## Tujuan

1. Unit bisa memberi **kode klasifikasi** pada surat, dipilih dari **daftar resmi**, bukan diketik bebas.
2. Kode tampil di nomor pada posisi tetap yang diatur template.
3. Surat tanpa kode tetap bernomor rapi: tidak ada `//` atau garis miring menggantung.
4. Nomor sisipan tetap bekerja: `11.2/011/SK/…`.
5. Nomor yang sudah terbit tidak berubah.

Bukan tujuan: kode klasifikasi arsip nasional lengkap (ratusan kode) — bisa menyusul memakai mekanisme yang sama.

## Rancangan

### 1. Daftar kode resmi (data induk)

Tabel baru `ClassificationCode`:

| Kolom | Isi |
|---|---|
| `unitId` | unit pemilik daftar (mis. `UNIGA.FEB`); kosong = berlaku untuk semua unit |
| `code` | kode yang dicetak, mis. `011`. Hanya huruf besar dan angka, 1–10 karakter. **Titik dan garis miring dilarang** (titik = sisipan, garis miring = pemisah). |
| `name` | arti kode, mis. "Program Studi Akuntansi" |
| `deletedAt` | kode dinonaktifkan, bukan dihapus (nomor lama tetap bisa ditelusuri) |

Unik per (`unitId`, `code`). Dikelola **Super Admin** di halaman baru *Kode Klasifikasi* (menu Pengaturan). Admin Unit hanya memilih, karena daftar harus resmi.

Tabel `ClassificationRequirement(unitId, letterTypeId)`: jenis surat yang **wajib** berkode di unit itu (mis. FEB + SK). Untuk pasangan lain kode boleh dipilih atau dikosongkan.

### 2. Token template baru

| Token | Bila surat berkode `011` | Bila tanpa kode |
|---|---|---|
| `[CLASS]` | `011` | kosong |
| `[CLASS/]` | `011/` | kosong (garis miring ikut hilang) |

`[CLASS/]` membuat satu template cukup untuk surat berkode dan tidak berkode. Contoh untuk FEB:

```
[SEQ]/[CLASS/][TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]
SK Akuntansi : 11/011/SK/UNIGA.FEB/XI/2026
Surat Tugas  : 127/ST/UNIGA.FEB/XI/2026
Sisipan      : 11.2/011/SK/UNIGA.FEB/XI/2026
```

(Bila diputuskan menulis `FEB/UNIGA` seperti kebiasaan FEB, lihat Pertanyaan 4.)

Validasi template (`validateNumberTemplate`): bila sebuah unit punya jenis surat yang wajib berkode, templatenya harus memuat `[CLASS]` atau `[CLASS/]`.

### 3. Arsip menyimpan kodenya

`Archive` mendapat `classificationCodeId` (boleh kosong) dan `classificationCode` (teks salinan, seperti `unitCode`/`letterTypeCode`), sehingga nomor lama tetap terbaca walau kode kelak dinonaktifkan.

### 4. Penghitung nomor urut

Bergantung pada Pertanyaan 2:

- **A. Satu penghitung per (unit, jenis, tahun) — bawaan, tanpa ubah skema penghitung.** SK FEB: 11/011, 12/012, 13/011 … Angka urut unik di FEB untuk SK; kode hanya penanda.
- **B. Penghitung per kode.** SK Akuntansi 1, 2, 3 …; SK Manajemen 1, 2, 3 … `NumberingSequence` mendapat kolom `classKey` (kosong = tanpa kode) dan kunci unik menjadi (unit, jenis, `classKey`, tahun). Pada pilihan ini template **wajib** memuat `[CLASS]`/`[CLASS/]`, karena tanpa kode di nomor, dua surat bisa bernomor sama.

Rekomendasi: **A**, kecuali FEB memang mengurutkan SK per prodi. A lebih sederhana, dan buku agenda unit tetap satu urutan.

### 5. Alur di aplikasi

- **Buat Nomor Surat**: setelah memilih jenis surat, muncul pilihan *Kode Klasifikasi* (daftar milik unit + daftar umum). Wajib bila pasangan unit–jenis ada di `ClassificationRequirement`; selain itu ada pilihan "— tanpa kode —". Pratinjau nomor ikut menampilkan kode.
- **Sisipan**: awalan/akhiran yang ditampilkan form (`splitTemplate`) dirender dengan kode yang dipilih, jadi pengguna cukup mengetik `11.2`.
- **Draf staf**: kode dipilih saat mengajukan dan disimpan di draf; nomor (beserta kode) diberikan saat Admin Unit menyetujui (`PATCH /api/archives/[id]`).
- **Surat masuk**: tidak memakai kode (nomor dari pengirim).
- **Daftar arsip, ekspor, laporan**: kolom/filter *Kode Klasifikasi* menampilkan kode dan artinya.
- **Aturan Penomoran 2027**: template kebijakan boleh memuat `[CLASS/]`; unit tanpa daftar kode tidak terpengaruh karena token itu kosong.

### 6. Yang tidak berubah

Nomor yang sudah terbit, nomor Arsip Lama, aturan `Archive.number` unik secara global, dan penghitung yang sudah berjalan.

## Bagian yang disentuh

| Bagian | Perubahan |
|---|---|
| `prisma/schema.prisma` + migrasi | `ClassificationCode`, `ClassificationRequirement`, kolom di `Archive` (dan `classKey` di `NumberingSequence` bila pilihan B) |
| `src/lib/format.ts` | token `[CLASS]`, `[CLASS/]`; aturan validasi |
| `src/lib/numbering.ts` | `allocateNextNumber`/`previewNextNumber` menerima kode |
| `src/app/api/archives/route.ts`, `[id]/route.ts`, `api/numbering/preview` | validasi kode milik unit, wajib/opsional, simpan di arsip |
| `src/app/dashboard/generate/generate-form.tsx` | pilihan kode, pratinjau, sisipan |
| halaman baru `/dashboard/classification-codes` + API | kelola daftar (Super Admin) |
| daftar arsip, ekspor, laporan | tampilkan dan filter kode |
| tes | token, validasi, alokasi (A/B), sisipan dengan kode, draf disetujui membawa kode, kode unit lain ditolak |

Perkiraan: 2–3 hari kerja termasuk tes dan uji di demo. Risiko sedang karena menyentuh inti penomoran; semua perubahan bersifat tambahan, nomor lama aman.

## Pertanyaan yang harus dijawab sebelum dibangun

1. **Daftar kode FEB**: 011, 012, 013 = prodi apa? Atau memakai kode prodi PDDikti (resmi nasional, mis. Akuntansi 62201, Manajemen 61201, Ekonomi Pembangunan 60201) supaya tidak perlu mengarang kode?
2. **Penghitung**: angka 11 pada `11.011` dihitung gabungan seluruh SK FEB (pilihan A) atau per prodi (pilihan B)?
3. **Kapan wajib**: hanya SK di FEB, atau juga jenis lain/unit lain? Surat yang tidak menyangkut prodi tertentu: tanpa kode (rekomendasi) atau kode `000`?
4. **Penulisan unit**: `UNIGA.FEB` (format 2027) atau `FEB/UNIGA` (kebiasaan FEB)? Untuk `FEB/UNIGA` perlu satu token lagi (mis. `[UNIT_PATH]` yang mencetak `FEB/UNIGA` dari `UNIGA.FEB`); tidak sulit, tetapi harus diputuskan untuk semua unit agar seragam.
5. **Urutan bagian** pada template 2027: jenis sebelum unit (`127/ST/UNIGA.FEB/…`, kebiasaan FEB) atau unit sebelum jenis (`12/UNIGA.WR1/ST/…`, bawaan aplikasi sekarang)?
6. **Dasar aturan**: dimasukkan ke Peraturan/SK Rektor tentang tata naskah dinas beserta lampiran daftar kode, dan dicocokkan dengan pedoman tata naskah dinas yang berlaku.

## Urutan kerja setelah disetujui

1. Rencana implementasi (`docs/superpowers/plans/`), lalu branch `feat/kode-klasifikasi`.
2. Skema + token + alokasi + tes; lalu form, daftar arsip, halaman kelola.
3. Uji di `persuratan-demo` dengan daftar kode FEB.
4. Masuk produksi bersama atau sebelum go-live format 2027 (1–3 Januari 2027).
