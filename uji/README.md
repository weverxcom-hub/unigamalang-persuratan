# Uji black box (situs demo)

Skrip uji dari sisi pengguna untuk https://persuratan-demo.vercel.app. Kedua skrip menolak berjalan bila URL bukan situs demo. Data uji diberi perihal "Contoh demo: UJI…".

```bash
set -a; . ~/.secrets/persuratan-demo.env; set +a          # URL + kata sandi akun demo (jangan disimpan di repo)
node uji/blackbox-api.mjs hasil-api.json                   # ±165 kasus API: login, hak akses, penomoran, penanda tangan,
                                                           # draf staf, bukti, VOID, visibilitas, pengiriman, disposisi, tiket, ekspor, NFR
CHROMIUM_PATH=~/.local/bin/chromium-pratinjau \
PLAYWRIGHT_PATH=~/.local/share/node-tools/node_modules/playwright \
node uji/blackbox-ui.mjs hasil-ui.json shots/              # ±75 kasus tampilan: login, halaman per peran, HP 390 px, XSS, formulir
```

- Kebutuhan dan rancangan kasus uji: `docs/pengujian/KEBUTUHAN-DAN-RANCANGAN-UJI.md`.
- Uji gagal login berulang (NFR-09) dijalankan paling akhir karena memicu pembatas login.
- Jangan arahkan ke produksi: skrip membuat surat dan menghabiskan nomor.
