# 2026-12-11 — Pengiriman surat (Terkirim / Diterima)

Pertanyaan rapat BAU 11 Des: surat sudah ttd tapi tidak dikirim; penerima mengaku tidak menerima (hanya difoto, WA tidak dibuka, HP rusak, lupa kirim); butuh bukti untuk arsip. Hari: "langsung aja dibuat".

## Rancangan
- Terbit (scan diunggah) TETAP terpisah dari pengiriman: nomor tidak tertahan.
- Penerima di UNIGA = `ArchiveCc` (dulu "Tembusan"): dapat surat di aplikasi + email saat Terbit, menekan **Sudah diterima** (`receivedAt/ById/ByName`).
- Penerima di luar UNIGA = `ArchiveDelivery` (nama, cara kirim FISIK/POS/EMAIL/WHATSAPP/DIAMBIL/LAINNYA, tanggal, keterangan/bukti teks, pencatat). Screenshot WA tidak wajib.
- Pengingat email sekali per surat/unit lewat cron harian `mark-overdue`: pengirim (penerima luar belum dicatat > 2 hari), unit penerima (belum konfirmasi > 3 hari).
- Filter Pengarsipan "Belum terkirim / belum diterima" (`?delivery=pending`; deep link `/dashboard/archives?pengiriman=tertunda`).

## File
- Migrasi `20261211010000_archive_delivery`; `src/lib/delivery.ts` (murni), `src/lib/delivery-notify.ts` (email + pengingat), API `src/app/api/archives/[id]/delivery/route.ts` (GET; POST add_external/remove_external/mark_sent/add_internal/confirm_received, audit tiap aksi).
- Notifikasi saat Terbit: POST arsip (langsung dengan bukti), unggah bukti, persetujuan draf dengan bukti.
- UI: formulir (Penerima di UNIGA + Penerima di luar UNIGA), `src/components/app/delivery-dialog.tsx` (DeliveryChip + DeliveryDialog), tombol Pengiriman (ikon truk) & label "Terkirim x/y · Diterima x/y" di daftar.
- Panduan bagian 11 baru "Mengirim surat dan konfirmasi diterima", FAQ, sinonim.
- Tes `__tests__/delivery.test.ts`.

## Diverifikasi
- vitest 255, tsc, eslint. Demo: lihat bagian bawah.

## Belum / catatan
- Bukti berupa FILE (foto resi/tanda terima) belum: sekarang keterangan teks. Bisa ditambah memakai alur unggah Drive yang ada.
- "Sejak terbit" memakai tanggal surat & updatedAt (tidak ada kolom issuedAt).
- Ekspor CSV/XLSX & cetak belum memuat status pengiriman.
