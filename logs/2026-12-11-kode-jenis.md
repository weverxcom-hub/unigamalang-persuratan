# 11 Des 2026 — penjelasan rinci kode jenis surat

- `src/lib/numbering-2027/letter-type-guide.ts`: untuk 14 kode jenis: definisi, bentuk naskah, dipakai untuk, "jangan tertukar" (kode pengganti), penanda tangan, kode lama, catatan, dan 2–8 contoh nomor per kode (dirender dengan `unitTemplate()` + `renderFormat()`). Juga `CHOOSE_STEPS` (9 pertanyaan memilih kode) dan `NAME_TO_CODE` (surat yang disebut menurut keperluannya: undangan, pengantar, rekomendasi, izin penelitian, SPPD, MoA, kontrak vendor, notula).
- Panduan bagian 7 diganti: ringkasan 14 kode (bertaut ke kartu tiap kode), cara memilih kode, kartu per kode, tabel nama surat → kode, padanan kode lama.
- Komentar `RETIRED_LETTER_TYPE_CODES` diperbaiki (PER masuk SE, bukan SK; sesuai keputusan 9 Des).
- Pegangan yang perlu dikonfirmasi BAU: "ada satu penerima luar → EKS"; surat rekomendasi → EKS; pernyataan pribadi tidak bernomor; pengantar laporan ke Rektor → INT.
- Tes: `__tests__/letter-type-guide.test.ts` (5). vitest 243 lulus, tsc, eslint bersih; tampilan dicek di dev lokal (1280 px dan 390 px).
