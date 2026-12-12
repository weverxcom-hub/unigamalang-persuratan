# Cadangan & Pemantauan — Sistem Persuratan UNIGAMALANG

Berlaku sejak Desember 2026, untuk tahun pertama yang memakai paket gratis (Vercel Hobby, Neon Free).

## Lokasi database produksi

- Neon, proyek `unigamalang-persuratan` (Singapura, Postgres 16), branch utama `production`, database `neondb`.
- Pemulihan bawaan Neon Free hanya **6 jam** ke belakang. Karena itu ada dua lapis cadangan lain di bawah.

## Lapis cadangan

| Lapis | Kapan | Disimpan | Masa simpan |
|---|---|---|---|
| Branch Neon (`cadangan-YYYY-MM-DD`) | Manual, sebelum go-live dan sebelum perubahan besar | Neon | Sampai dihapus (atur *Expires: Never*; bawaan Neon *After 1 day*) |
| `pg_dump` terenkripsi | Otomatis tiap hari 02:00 WIB (`.github/workflows/backup-db.yml`) | Artefak GitHub Actions | 30 hari |

Repo GitHub ini **publik**: artefak bisa diunduh siapa pun yang punya akun GitHub. Karena itu berkas dienkripsi (gpg AES-256) sebelum diunggah. Tanpa kata sandi cadangan, isinya tidak bisa dibaca.

### Menyiapkan cadangan otomatis (sekali)

Isi dua *secret* repo (Settings → Secrets and variables → Actions), atau lewat terminal:

```
gh secret set BACKUP_DATABASE_URL -R weverxcom-hub/unigamalang-persuratan
gh secret set BACKUP_PASSPHRASE   -R weverxcom-hub/unigamalang-persuratan
```

- `BACKUP_DATABASE_URL`: *connection string* branch `production` dari Neon → Connect, **tanpa** "Connection pooling" (host tanpa `-pooler`).
- `BACKUP_PASSPHRASE`: kata sandi panjang acak. Simpan juga di tempat aman milik BAU (mis. `_rahasia\` di komputer BAU dan pengelola kata sandi). **Kalau hilang, semua cadangan tidak bisa dibuka.**

Lalu jalankan sekali dari tab Actions → "Cadangan database harian" → *Run workflow*, dan pastikan hijau.

### Hal yang perlu dipantau

- Run yang gagal mengirim email ke akun GitHub yang terakhir mengubah jadwal workflow.
- GitHub **menonaktifkan workflow terjadwal di repo publik setelah 60 hari tanpa aktivitas repo**. Saat cek bulanan, buka tab Actions; bila ada peringatan "This scheduled workflow is disabled", tekan *Enable workflow*.

## Memulihkan data

Jangan memulihkan langsung ke branch `production`. Pulihkan ke branch baru, periksa, baru arahkan aplikasi ke sana bila perlu.

1. Neon → Branches → *Create branch* dari `production`, centang **Branch schema only** (kosong), mis. `pulih-YYYY-MM-DD`. Ambil *connection string*-nya (tanpa pooling).
2. GitHub → Actions → run cadangan pada tanggal yang dipilih → unduh artefak `cadangan-db-…` (zip berisi `persuratan-….dump.gpg`).
3. Dekripsi (perlu `gpg`, mis. Git for Windows sudah menyertakannya):
   ```
   gpg --decrypt --output persuratan.dump persuratan-YYYY-MM-DD-HHMM.dump.gpg
   ```
4. Pulihkan (perlu `pg_restore` versi 16 atau lebih baru):
   ```
   pg_restore --no-owner --no-acl --clean --if-exists -d "<connection string branch pulih>" persuratan.dump
   ```
5. Periksa jumlah baris (Neon → SQL Editor pada branch pulihan), mis. `SELECT count(*) FROM "Archive";`.
6. Bila datanya benar, buat dulu branch cadangan dari `production` (kondisi rusak tetap tersimpan), lalu pada jam sepi jalankan perintah langkah 4 dengan *connection string* `production`. Cek ulang jumlah baris dan buka situsnya.

Uji pemulihan ke branch kosong **setiap 3 bulan** supaya prosedurnya terbukti, lalu hapus branch ujinya.

## Pemantauan situs

- UptimeRobot (akun BAU, gratis) memeriksa halaman utama `https://surat.unigamalang.ac.id` tiap 5 menit dan mengirim peringatan bila situs mati. Halaman utama tidak menyentuh database. Alternatif yang lebih ringan: `GET /api/health` → `{"status":"ok"}`, juga tanpa database.
- `GET /api/health?db=1` dengan header `Authorization: Bearer <CRON_SECRET>` → ikut menjalankan `SELECT 1` (tanpa header itu parameter diabaikan, sejak audit 12-12-2026). **Jangan** dipakai untuk pemantau 5 menit selama memakai Neon Free: database akan menyala terus (±182 CU-jam/bulan, jatah gratis 100). Database sudah dicek sekali sehari oleh cadangan otomatis.
- Error aplikasi dikirim ke Sentry (organisasi `unigamalang`, data di Uni Eropa, login Google akun institusi BAU; aktif di produksi sejak 6 Des 2026, tidak di demo) bila `SENTRY_DSN` (server) dan `NEXT_PUBLIC_SENTRY_DSN` (browser) diisi di Vercel; tanpa itu, tidak ada yang dikirim. Variabel `NEXT_PUBLIC_*` terbaca saat build, jadi deploy ulang setelah mengisinya.

## Menjaga jatah gratis

| Layanan | Jatah gratis | Cek bulanan di | Naik paket bila |
|---|---|---|---|
| Neon | 100 CU-jam/bulan, 0,5 GB | Neon → Billing/Usage | Lewat 80 CU-jam sebulan |
| Resend | 100 email/hari | Resend → Usage | Rutin lewat 70 email/hari |
| Sentry | 5.000 error/bulan | Sentry → Stats | Tidak perlu; banyak error = ada yang harus diperbaiki |
| Vercel Hobby | Batas per akun | Vercel → Usage | Ada peringatan batas atau diminta naik paket |

Ukuran compute Neon dibatasi maksimum 0,25 CU (Neon → Branches → `production` → Compute → Edit) agar pemakaian jam kerja tetap sekitar 44 CU-jam/bulan.
