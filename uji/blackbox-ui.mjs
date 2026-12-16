// Black-box UI test for the DEMO site (Playwright, headless Chromium).
// Usage: set -a; . ~/.secrets/persuratan-demo.env; set +a;
//        NODE_PATH=~/.local/share/node-tools/node_modules node uji/blackbox-ui.mjs out.json shots/
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const BASE = (process.env.PERSURATAN_DEMO_URL || "").replace(/\/$/, "");
const PW = process.env.PERSURATAN_DEMO_PASSWORD;
// Akun latihan (admin.*@, staf.*@) memakai sandi latihan bersama sejak 16-12-2026;
// superadmin@ tetap PERSURATAN_DEMO_PASSWORD. Tanpa sandi latihan, semua akun memakai PW.
const PW_LATIHAN = process.env.PERSURATAN_LATIHAN_PASSWORD || PW;
const sandiUntuk = (email) => (/^superadmin(@|$)/.test(String(email)) ? PW : PW_LATIHAN);
if (!BASE.includes("persuratan-demo") || !PW) {
  console.error("Refusing to run: demo URL and password required.");
  process.exit(2);
}
const OUT = process.argv[2] || "hasil-ui.json";
const SHOTS = process.argv[3] || "shots";
mkdirSync(SHOTS, { recursive: true });
const results = [];
const rec = (id, meta, pass, actual) => {
  const r = { id, ...meta, status: pass === null ? "TIDAK DIUJI" : pass ? "LULUS" : "GAGAL", actual: String(actual).slice(0, 300) };
  results.push(r);
  console.log(`${r.status.padEnd(11)} ${id.padEnd(10)} ${meta.desc} → ${r.actual}`);
};
const M = (modul, kebutuhan, teknik, peran, desc, expected) => ({ modul, kebutuhan, teknik, peran, desc, expected });

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });

async function session(email, viewport = { width: 1366, height: 860 }) {
  const ctx = await browser.newContext({ viewport, locale: "id-ID" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
  page.on("dialog", async (d) => {
    errors.push(`DIALOG: ${d.message()}`);
    await d.dismiss();
  });
  if (email) {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', sandiUntuk(email));
    await Promise.all([page.waitForURL(/\/dashboard/, { timeout: 20000 }), page.click('button[type="submit"]')]);
  }
  return { ctx, page, errors };
}

// ── Login lewat formulir ──
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "superadmin@unigamalang.ac.id");
  await page.fill('input[type="password"]', "SalahSekali123!");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2500);
  const txt = await page.locator("body").innerText();
  rec("UI-AUT-01", M("Autentikasi", "KF-01", "Partisi ekuivalen (tidak valid)", "anon", "Formulir masuk dengan kata sandi salah", "Tetap di /login dengan pesan galat"), /\/login/.test(page.url()) && /salah|tidak valid|gagal/i.test(txt), `${page.url()} | ${txt.match(/[^\n]*(salah|tidak valid|gagal)[^\n]*/i)?.[0] ?? "tanpa pesan"}`);
  await ctx.close();
}

const roles = [
  ["super", "superadmin@unigamalang.ac.id"],
  ["bau", "admin.bau@unigamalang.ac.id"],
  ["staf", "staf.feb@unigamalang.ac.id"],
];
const pages = [
  "/dashboard", "/dashboard/archives", "/dashboard/generate", "/dashboard/dispositions", "/dashboard/panduan",
  "/dashboard/profile", "/dashboard/my-tickets", "/dashboard/reports", "/dashboard/reports/letters", "/dashboard/arsip-lama",
  "/dashboard/letter-type-requests",
  "/dashboard/users", "/dashboard/units", "/dashboard/letter-types", "/dashboard/audit", "/dashboard/numbering-rule",
  "/dashboard/tickets", "/dashboard/reports/user-activity", "/dashboard/reports/tickets",
];
const superOnly = new Set(["/dashboard/users", "/dashboard/units", "/dashboard/audit", "/dashboard/numbering-rule", "/dashboard/tickets", "/dashboard/reports/user-activity", "/dashboard/reports/tickets", "/dashboard/letter-types"]);

for (const [who, email] of roles) {
  const s = await session(email);
  rec(`UI-LOGIN-${who}`, M("Autentikasi", "KF-01", "Partisi ekuivalen (valid)", email, "Masuk lewat formulir", "Masuk ke /dashboard"), /\/dashboard/.test(s.page.url()), s.page.url());
  for (const p of pages) {
    s.errors.length = 0;
    let status = 0;
    try {
      const resp = await s.page.goto(`${BASE}${p}`, { waitUntil: "networkidle", timeout: 30000 });
      status = resp?.status() ?? 0;
    } catch (e) {
      status = `timeout`;
    }
    const finalPath = new URL(s.page.url()).pathname;
    // Pengajuan jenis surat is an Admin Unit page (Super Admin reviews them under Jenis Surat).
    const restricted = (who !== "super" && superOnly.has(p)) || (p === "/dashboard/letter-type-requests" && who !== "bau");
    const body = await s.page.locator("body").innerText().catch(() => "");
    const crashed = /Application error|Terjadi kesalahan|Something went wrong|500/.test(body.slice(0, 400));
    const id = `UI-PG-${who}-${p.replace("/dashboard", "").replace(/\//g, "-") || "-home"}`;
    if (restricted) {
      rec(id, M("Hak akses", "KNF-02", "Matriks peran × halaman", email, `Buka ${p}`, "Dialihkan (tidak menampilkan halaman)"), finalPath !== p, `akhir di ${finalPath}`);
    } else {
      const errs = s.errors.filter((e) => !/favicon|Failed to load resource: the server responded with a status of 40[134]/.test(e));
      rec(id, M("Tampilan", "KNF-06", "Uji asap halaman", email, `Buka ${p}`, "Tampil tanpa galat dan tanpa error konsol"), status === 200 && finalPath === p && !crashed && errs.length === 0, `${status} ${finalPath}${crashed ? " HALAMAN GALAT" : ""}${errs.length ? " | " + errs.slice(0, 2).join(" ; ") : ""}`);
    }
  }
  await s.ctx.close();
}

// ── Tampilan HP (390 px): tidak ada geser horizontal ──
{
  const s = await session("admin.bau@unigamalang.ac.id", { width: 390, height: 844 });
  for (const p of ["/dashboard", "/dashboard/archives", "/dashboard/generate", "/dashboard/dispositions", "/dashboard/panduan"]) {
    await s.page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
    const over = await s.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const file = `${SHOTS}/hp${p.replace(/\//g, "_")}.png`;
    await s.page.screenshot({ path: file, fullPage: false }).catch(() => {});
    rec(`UI-HP${p.replace("/dashboard", "").replace(/\//g, "-") || "-home"}`, M("Tampilan", "KNF-06", "Uji kegunaan (HP 390 px)", "admin.bau", `Buka ${p} di layar HP`, "Tidak ada geser horizontal"), over <= 1, `lebih lebar ${over} px`);
  }

  // ── Formulir: pilihan penanda tangan ──
  await s.page.setViewportSize({ width: 1366, height: 860 });
  await s.page.goto(`${BASE}/dashboard/generate`, { waitUntil: "networkidle" });
  const t = await s.page.locator("body").innerText();
  rec("UI-SGN-01", M("Penanda tangan", "KF-03", "Tabel keputusan", "admin.bau", "Formulir Buat Nomor unit 111", "Ada pilihan Ditandatangani oleh (Rektor 111.0, WR I, WR II)"), /Ditandatangani oleh/.test(t) && /111\.0/.test(t), /Ditandatangani oleh/.test(t) ? "pilihan tampil" : "pilihan tidak tampil");
  rec("UI-DLV-00", M("Pengiriman", "KF-07", "Uji asap", "admin.bau", "Formulir memuat isian penerima", "Ada Penerima di UNIGA dan Penerima di luar UNIGA"), /Penerima di UNIGA/.test(t) && /Penerima di luar UNIGA/.test(t), "");

  // ── XSS: perihal berisi HTML tampil sebagai teks ──
  s.errors.length = 0;
  await s.page.goto(`${BASE}/dashboard/archives?q=${encodeURIComponent("onerror")}`, { waitUntil: "networkidle" });
  await s.page.waitForTimeout(1500);
  const body = await s.page.locator("body").innerText();
  const dialog = s.errors.some((e) => e.startsWith("DIALOG"));
  rec("UI-XSS-01", M("Keamanan", "KNF-01", "Uji keamanan (XSS)", "admin.bau", "Daftar arsip menampilkan perihal berisi <img onerror> dan <script>", "Ditampilkan sebagai teks, tidak ada skrip berjalan"), !dialog && /<img src=x onerror/.test(body), dialog ? "SKRIP BERJALAN" : /<img src=x/.test(body) ? "tampil sebagai teks" : "baris uji tidak ditemukan");

  // ── Dialog Pengiriman ──
  await s.page.goto(`${BASE}/dashboard/archives`, { waitUntil: "networkidle" });
  const btn = s.page.locator('button[title="Pengiriman"]').first();
  if (await btn.count()) {
    await btn.click();
    await s.page.waitForSelector('[role="dialog"]', { timeout: 10000 }).catch(() => {});
    // The dialog loads its data after opening.
    await s.page.locator('[role="dialog"]').getByText("Penerima di luar UNIGA").first().waitFor({ timeout: 15000 }).catch(() => {});
    const dt = await s.page.locator('[role="dialog"]').innerText().catch(() => "");
    await s.page.screenshot({ path: `${SHOTS}/dialog-pengiriman.png` }).catch(() => {});
    rec("UI-DLV-01", M("Pengiriman", "KF-07", "Uji asap", "admin.bau", "Klik tombol Pengiriman di daftar arsip", "Jendela Pengiriman Surat terbuka dengan daftar penerima"), /Pengiriman Surat/.test(dt) && /Penerima di UNIGA/.test(dt), dt.split("\n").slice(0, 3).join(" | "));
  } else rec("UI-DLV-01", M("Pengiriman", "KF-07", "Uji asap", "admin.bau", "Tombol Pengiriman", "Ada"), false, "tombol tidak ditemukan");
  await s.ctx.close();
}
{
  const s = await session("admin.feb.mn@unigamalang.ac.id");
  await s.page.goto(`${BASE}/dashboard/generate`, { waitUntil: "networkidle" });
  const t = await s.page.locator("body").innerText();
  rec("UI-SGN-02", M("Penanda tangan", "KF-03", "Tabel keputusan", "admin.feb.mn", "Formulir Buat Nomor prodi 012", "Tidak ada pilihan Ditandatangani oleh"), !/Ditandatangani oleh/.test(t), /Ditandatangani oleh/.test(t) ? "pilihan tampil" : "tidak tampil");
  await s.ctx.close();
}
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const r = await page.goto(`${BASE}/panduan`, { waitUntil: "networkidle" });
  const t = await page.locator("body").innerText();
  rec("UI-PAN-01", M("Panduan", "KF-13", "Uji asap", "anon", "Panduan publik memuat bagian Pengiriman", "200 dan ada bagian Mengirim surat dan konfirmasi diterima"), r.status() === 200 && /Mengirim surat dan konfirmasi diterima/.test(t), r.status());
  await ctx.close();
}

await browser.close();
writeFileSync(OUT, JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), results }, null, 2));
const sum = results.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {});
console.log("\nRINGKASAN UI", sum);
