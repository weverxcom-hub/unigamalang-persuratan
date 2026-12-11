# 2026-12-11 — Uji black box menyeluruh + masalah unggah PDF

Permintaan Hari: skill pemeriksa sistem/kebutuhan/black box; pasang bila belum ada; uji mendalam.

## Skill
- Katalog plugin dan GitHub dicek. Dipasang skill resmi Anthropic `webapp-testing` (anthropics/skills, Playwright) dan skill sendiri `uji-sistem` (~/.claude/skills; kebutuhan → kasus uji → eksekusi → laporan). Skill komunitas (0–3 bintang) tidak dipasang.

## Uji (situs demo)
- Kebutuhan & rancangan: `docs/pengujian/KEBUTUHAN-DAN-RANCANGAN-UJI.md` (KF-01..13, KNF-01..06).
- Skrip: `uji/blackbox-api.mjs` (165 kasus), `uji/blackbox-ui.mjs` (72 kasus), `uji/laporan.py` (XLSX).
- Putaran akhir: 234 lulus, 3 gagal (keputusan). Laporan: folder catatan proyek "Laporan Uji Black Box 11 Des 2026.xlsx".
- Kegagalan putaran pertama yang ternyata salah skrip: kode unit lama UNIGA.FEB, berkas bukti inline di demo, halaman admin dialihkan lewat streaming (NEXT_REDIRECT), /dashboard/legacy-decrees = alias arsip-lama, dialog pengiriman belum termuat.

## Temuan & perbaikan (PR #74, di demo, BELUM produksi)
1. Unggah PDF produksi gagal "Vercel Blob: Failed to retrieve the client token" (13.29 WIB, surat 001/INT/BP3M/UNIGA/XII/2026): PUT browser→googleapis gagal, fallback Blob rusak. Kini coba ulang 3x → relay server `/api/gdrive/upload` (≤ 4 MB) → pesan Indonesia; Blob dihapus dari unggah bukti.
2. Halaman melebar di HP (Buat Nomor +160 px, Panduan +192 px) — `<code>` dilipat di tempat itu saja (aturan global sempat memotong nomor di tabel Pengarsipan; sudah dibatalkan).
3. React #418 di /dashboard/panduan (Badge div di dalam p).
4. Unggah bukti ke surat VOID → kini 409.

## Perlu keputusan
- AUT-11: Keluar tidak mencabut cookie (berlaku s.d. 7 hari).
- NUM-26/INC-05: staf bisa mengajukan sisipan & surat masuk sebagai draf, panduan bilang tidak boleh.

## Belum diuji
Email, SSO/Google login, cron pengingat, Arsip Lama unggah, Terapkan aturan 2027, uji beban.
