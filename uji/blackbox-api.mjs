// Black-box API test suite for the DEMO site only.
// Usage: set -a; . ~/.secrets/persuratan-demo.env; set +a; node uji/blackbox-api.mjs out.json
// Every letter it creates has a subject starting with "Contoh demo: UJI".
import { writeFileSync } from "node:fs";

const BASE = (process.env.PERSURATAN_DEMO_URL || "").replace(/\/$/, "");
const PW = process.env.PERSURATAN_DEMO_PASSWORD;
// Akun latihan (admin.*@, staf.*@) memakai sandi latihan bersama sejak 16-12-2026;
// superadmin@ tetap PERSURATAN_DEMO_PASSWORD. Tanpa sandi latihan, semua akun memakai PW.
const PW_LATIHAN = process.env.PERSURATAN_LATIHAN_PASSWORD || PW;
const sandiUntuk = (email) => (/^superadmin(@|$)/.test(String(email)) ? PW : PW_LATIHAN);
if (!BASE.includes("persuratan-demo") || !PW) {
  console.error("Refusing to run: PERSURATAN_DEMO_URL must be the demo site and the password must be set.");
  process.exit(2);
}
const OUT = process.argv[2] || "hasil-api.json";
const TAG = "Contoh demo: UJI";
const results = [];
const now = new Date();
const today = now.toISOString().slice(0, 10);

class Client {
  constructor(name) {
    this.name = name;
    this.cookie = "";
  }
  async req(method, path, body, { raw = false, origin = BASE, redirect = "manual", headers = {} } = {}) {
    const h = { ...headers };
    if (this.cookie) h.cookie = this.cookie;
    if (method !== "GET") h.origin = origin;
    let payload;
    if (body !== undefined) {
      if (raw) payload = body;
      else {
        payload = JSON.stringify(body);
        h["content-type"] = "application/json";
      }
    }
    const t0 = performance.now();
    const res = await fetch(BASE + path, { method, headers: h, body: payload, redirect });
    const ms = Math.round(performance.now() - t0);
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) {
      const kv = c.split(";")[0];
      if (kv.startsWith("unigamalang_session=")) this.cookie = /=$/.test(kv) || c.includes("Max-Age=0") ? "" : kv;
    }
    const ct = res.headers.get("content-type") || "";
    let json = null;
    let text = "";
    if (ct.includes("json")) json = await res.json().catch(() => null);
    else text = await res.text().catch(() => "");
    return { status: res.status, json, text, ms, headers: res.headers, location: res.headers.get("location") };
  }
  get(p, o) { return this.req("GET", p, undefined, o); }
  post(p, b, o) { return this.req("POST", p, b, o); }
  patch(p, b, o) { return this.req("PATCH", p, b, o); }
  del(p, o) { return this.req("DELETE", p, undefined, o); }
}

function rec(id, meta, pass, actual, ms) {
  const r = { id, ...meta, status: pass === null ? "TIDAK DIUJI" : pass ? "LULUS" : "GAGAL", actual: String(actual).slice(0, 300), ms };
  results.push(r);
  console.log(`${r.status.padEnd(11)} ${id.padEnd(8)} ${meta.desc} → ${r.actual}`);
  return pass;
}
const short = (r) => `${r.status} ${r.json?.error ?? r.json?.archive?.number ?? ""}`.trim();
async function tc(id, meta, fn) {
  try {
    await fn();
  } catch (e) {
    rec(id, meta, false, `EXCEPTION ${e.message}`);
  }
}
const M = (modul, kebutuhan, teknik, peran, desc, expected) => ({ modul, kebutuhan, teknik, peran, desc, expected });

const u = {
  super: new Client("superadmin"),
  bau: new Client("admin.bau"),
  wr1: new Client("admin.wr1"),
  wr2: new Client("admin.wr2"),
  feb: new Client("admin.feb"),
  mn: new Client("admin.feb.mn"),
  staf: new Client("staf.feb"),
};
const EMAIL = {
  super: "superadmin", bau: "admin.bau", wr1: "admin.wr1", wr2: "admin.wr2",
  feb: "admin.feb", mn: "admin.feb.mn", staf: "staf.feb",
};
const ROLE = { super: "SUPER_ADMIN", bau: "ADMIN_UNIT", wr1: "ADMIN_UNIT", wr2: "ADMIN_UNIT", feb: "ADMIN_UNIT", mn: "ADMIN_UNIT", staf: "USER" };

const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const seqOf = (n) => Number(String(n).split("/")[0]);

// ───────────────────────── A. Autentikasi ─────────────────────────
for (const [k, c] of Object.entries(u)) {
  await tc(`AUT-${k}`, M("Autentikasi", "KF-01", "Partisi ekuivalen (valid)", k, `Masuk dengan akun ${EMAIL[k]}`, `200, peran ${ROLE[k]}`), async () => {
    const r = await c.post("/api/auth/login", { email: `${EMAIL[k]}@unigamalang.ac.id`, password: sandiUntuk(EMAIL[k]) });
    const me = await c.get("/api/auth/me");
    const role = me.json?.user?.role ?? me.json?.role;
    rec(`AUT-${k}`, M("Autentikasi", "KF-01", "Partisi ekuivalen (valid)", k, `Masuk dengan akun ${EMAIL[k]}`, `200, peran ${ROLE[k]}`), r.status === 200 && role === ROLE[k], `${r.status}, peran ${role}`, r.ms);
  });
}
const anon = new Client("anon");
{
  const m = M("Autentikasi", "KF-01", "Partisi ekuivalen (tidak valid)", "anon", "Kata sandi salah untuk akun terdaftar", "401, pesan umum tanpa membocorkan apakah email terdaftar");
  const r = await anon.post("/api/auth/login", { email: "superadmin@unigamalang.ac.id", password: "SalahSekali123!" });
  const r2 = await anon.post("/api/auth/login", { email: "tidak.ada.uji@unigamalang.ac.id", password: "SalahSekali123!" });
  rec("AUT-01", m, r.status === 401 && r.json?.error === r2.json?.error, `${r.status} "${r.json?.error}" vs email tak terdaftar ${r2.status} "${r2.json?.error}"`, r.ms);
}
{
  const r = await anon.post("/api/auth/login", { email: "orang@gmail.com", password: "apapun123" });
  rec("AUT-02", M("Autentikasi", "KF-01", "Partisi ekuivalen (domain)", "anon", "Email di luar @unigamalang.ac.id", "403"), r.status === 403, short(r), r.ms);
}
{
  const r = await anon.post("/api/auth/login", { email: "bukan-email", password: "x" });
  rec("AUT-03", M("Autentikasi", "KF-01", "Validasi format", "anon", "Format email salah", "400"), r.status === 400, short(r), r.ms);
}
{
  const r = await anon.post("/api/auth/login", { email: "superadmin@unigamalang.ac.id", password: "" });
  rec("AUT-04", M("Autentikasi", "KF-01", "Nilai batas (kosong)", "anon", "Kata sandi kosong", "400"), r.status === 400, short(r), r.ms);
}
{
  const r = await anon.post("/api/auth/login", "{rusak", { raw: true, headers: { "content-type": "application/json" } });
  rec("AUT-05", M("Autentikasi", "KNF-03", "Uji negatif", "anon", "Body JSON rusak", "400, bukan 500"), r.status === 400, short(r), r.ms);
}
{
  const r = await anon.get("/api/auth/me");
  rec("AUT-06", M("Autentikasi", "KNF-01", "Uji negatif", "anon", "Akses /api/auth/me tanpa login", "401"), r.status === 401, short(r), r.ms);
}
{
  const r = await anon.get("/dashboard");
  rec("AUT-07", M("Autentikasi", "KNF-01", "Uji negatif", "anon", "Buka /dashboard tanpa login", "Dialihkan ke /login"), [302, 303, 307, 308].includes(r.status) && /\/login/.test(r.location || ""), `${r.status} → ${r.location}`, r.ms);
}
{
  const fake = new Client("fake");
  fake.cookie = "unigamalang_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4Iiwicm9sZSI6IlNVUEVSX0FETUlOIn0.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  const r = await fake.get("/api/users");
  rec("AUT-08", M("Autentikasi", "KNF-01", "Uji keamanan", "anon", "Cookie sesi palsu (JWT tanpa tanda tangan sah)", "401"), r.status === 401, short(r), r.ms);
}
{
  const r = await u.bau.post("/api/tickets", { title: "Uji origin", description: "Uji origin asing dari skrip" }, { origin: "https://situs-jahat.example" });
  rec("AUT-09", M("Autentikasi", "KNF-01", "Uji keamanan (CSRF)", "admin.bau", "POST dengan header Origin situs lain", "403"), r.status === 403, short(r), r.ms);
}
{
  const c = new Client("super2");
  await c.post("/api/auth/login", { email: "superadmin@unigamalang.ac.id", password: PW });
  const saved = c.cookie;
  await c.post("/api/auth/logout", {});
  const r = await c.get("/api/auth/me");
  rec("AUT-10", M("Autentikasi", "KF-01", "Transisi status sesi", "superadmin", "Keluar lalu akses /api/auth/me", "401"), r.status === 401, short(r), r.ms);
  const reuse = new Client("reuse");
  reuse.cookie = saved;
  const r2 = await reuse.get("/api/auth/me");
  rec("AUT-11", M("Autentikasi", "KNF-01", "Uji keamanan", "superadmin", "Memakai ulang cookie lama setelah keluar", "Sebaiknya 401 (sesi dicabut)"), r2.status === 401, `${r2.status} (cookie lama ${r2.status === 200 ? "masih berlaku" : "ditolak"})`, r2.ms);
}

// Keluar (AUT-10) menaikkan sessionVersion, jadi SEMUA sesi superadmin ikut dicabut
// (perilaku yang benar sejak PR #80). Masuk ulang sebelum memakai u.super lagi.
await u.super.post("/api/auth/login", { email: "superadmin@unigamalang.ac.id", password: PW });

// Reference data
const unitsRes = await u.super.get("/api/units");
const units = unitsRes.json?.units ?? unitsRes.json ?? [];
const U = Object.fromEntries(units.map((x) => [x.code, x]));
const ltRes = await u.super.get("/api/letter-types");
const types = ltRes.json?.letterTypes ?? ltRes.json ?? [];
const T = Object.fromEntries(types.filter((t) => !t.unitId).map((t) => [t.code, t]));
for (const t of types) if (!T[t.code]) T[t.code] = t;
const need = ["111", "101", "102", "FEB", "012", "UNIGA"].filter((c) => !U[c]);
const needT = ["EKS", "INT", "SK", "SE", "ST"].filter((c) => !T[c]);
if (need.length || needT.length) {
  console.error("Data rujukan demo tidak lengkap:", need, needT);
}

const mk = (c, over = {}) =>
  c.post("/api/archives", {
    unitId: U["111"].id,
    letterTypeId: T.EKS.id,
    subject: `${TAG} ${Math.random().toString(36).slice(2, 7)}`,
    recipient: "Penerima uji",
    direction: "OUTGOING",
    ...over,
  });

// ───────────────────────── B. Hak akses (matriks peran) ─────────────────────────
const access = [
  ["ACC-01", "GET", "/api/numbering/policy", "Melihat aturan penomoran (API)", { super: 200, bau: 403, staf: 403 }],
  ["ACC-02", "POST", "/api/units", "Menambah unit", { bau: 403, staf: 403 }, { code: "UJI", name: "U" }],
  ["ACC-03", "POST", "/api/users", "Menambah akun", { bau: 403, staf: 403 }, { name: "Uji", email: "uji.x@unigamalang.ac.id", password: "a", role: "USER" }],
  ["ACC-04", "POST", "/api/letter-types", "Menambah jenis surat", { bau: 403, staf: 403 }, { code: "UJI", name: "Uji" }],
  ["ACC-05", "PATCH", "/api/numbering/sequence", "Mengubah nomor urut", { bau: 403, staf: 403 }, { unitId: "x", letterTypeId: "x", year: 2026, value: 1 }],
  ["ACC-06", "GET", "/api/dispositions?box=all", "Melihat semua disposisi", { super: 200, bau: 403, staf: 403 }],
  ["ACC-07", "GET", "/api/letter-type-requests", "Melihat pengajuan jenis surat", { super: 200, bau: 200, staf: 403 }],
  ["ACC-08", "GET", "/dashboard/users", "Halaman Akun Pengguna", { super: 200, bau: "redir", staf: "redir" }],
  ["ACC-09", "GET", "/dashboard/audit", "Halaman Audit Log", { super: 200, bau: "redir", staf: "redir" }],
  ["ACC-10", "GET", "/dashboard/numbering-rule", "Halaman Aturan Penomoran", { super: 200, bau: "redir", staf: "redir" }],
  ["ACC-11", "GET", "/dashboard/tickets", "Halaman Tiket (kelola)", { super: 200, bau: "redir", staf: "redir" }],
  ["ACC-12", "GET", "/dashboard/units", "Halaman Unit", { super: 200, bau: "redir", staf: "redir" }],
  ["ACC-13", "POST", "/api/letter-type-requests", "Mengajukan jenis surat", { staf: 403 }, { code: "UJI", name: "Uji" }],
];
for (const [id, method, path, desc, exp, body] of access) {
  for (const [who, want] of Object.entries(exp)) {
    const m = M("Hak akses", "KNF-02", "Matriks peran × aksi", EMAIL[who], `${desc} sebagai ${EMAIL[who]}`, want === "redir" ? "Ditolak (dialihkan / 404)" : String(want));
    await tc(`${id}${who[0]}`, m, async () => {
      const r = await u[who].req(method, path, body);
      // Pages redirect inside the streamed response (NEXT_REDIRECT), so a 200
      // without the page's own content counts as a redirect.
      const redirected = r.status !== 200 || /NEXT_REDIRECT/.test(r.text);
      const ok = want === "redir" ? redirected : want === 200 ? r.status === 200 && !/NEXT_REDIRECT/.test(r.text) : r.status === want;
      rec(`${id}-${who}`, m, ok, `${r.status}${r.location ? " → " + r.location : ""}`, r.ms);
    });
  }
}
{
  const r = await u.super.post("/api/users", { name: "Uji", email: "uji.batas@unigamalang.ac.id", password: "Ab1!", role: "USER" });
  rec("ACC-14", M("Hak akses", "KF-10", "Nilai batas (kata sandi < 8)", "superadmin", "Super admin menambah akun dengan kata sandi 4 karakter", "400 (akun tidak dibuat)"), r.status === 400, short(r), r.ms);
}
{
  const r = await u.super.post("/api/units", { code: "UJ1", name: "ab" });
  rec("ACC-15", M("Hak akses", "KF-10", "Nilai batas (nama < 3)", "superadmin", "Super admin menambah unit bernama 2 karakter", "400"), r.status === 400, short(r), r.ms);
}

// ───────────────────────── C. Penomoran ─────────────────────────
const NUM = (id, desc, exp, teknik = "Partisi ekuivalen", peran = "admin.bau") => M("Penomoran", "KF-02", teknik, peran, desc, exp);
let eks1;
await tc("NUM-01", NUM("NUM-01", "Ambil nomor EKS unit 111", "201, PENDING_PROOF, pola n/EKS/111/UNIGA/BULAN/2026"), async () => {
  const r = await mk(u.bau);
  eks1 = r.json?.archive;
  rec("NUM-01", NUM("NUM-01", "Ambil nomor EKS unit 111", "201, PENDING_PROOF, pola n/EKS/111/UNIGA/BULAN/2026"), r.status === 201 && eks1?.status === "PENDING_PROOF" && /^\d+\/EKS\/111\/UNIGA\/[IVXL]+\/\d{4}$/.test(eks1?.number), `${r.status} ${eks1?.number} ${eks1?.status}`, r.ms);
});
await tc("NUM-02", NUM("", "", ""), async () => {
  const r = await mk(u.bau);
  rec("NUM-02", NUM("", "Ambil nomor EKS berikutnya", "nomor urut +1"), seqOf(r.json?.archive?.number) === seqOf(eks1.number) + 1, `${eks1.number} → ${r.json?.archive?.number}`, r.ms);
});
let int1;
await tc("NUM-03", NUM("", "", ""), async () => {
  const before = await mk(u.bau);
  const ri = await mk(u.bau, { letterTypeId: T.INT.id });
  int1 = ri.json?.archive;
  const after = await mk(u.bau);
  rec("NUM-03", NUM("", "Nomor INT tidak memajukan urutan EKS", "EKS berurutan walau di tengahnya ada INT", "Tabel keputusan (jenis)"), /\/INT\/111\//.test(int1?.number) && seqOf(after.json?.archive?.number) === seqOf(before.json?.archive?.number) + 1, `EKS ${before.json?.archive?.number}, INT ${int1?.number}, EKS ${after.json?.archive?.number}`);
});
await tc("NUM-04", NUM("", "", ""), async () => {
  const p = await u.bau.post("/api/numbering/preview", { unitId: U["111"].id, letterTypeId: T.EKS.id });
  const r = await mk(u.bau);
  const pv = p.json?.number ?? p.json?.preview?.number ?? p.json?.preview;
  rec("NUM-04", NUM("", "Pratinjau nomor sama dengan nomor yang diberikan", "pratinjau = nomor hasil"), pv === r.json?.archive?.number, `pratinjau ${JSON.stringify(pv)} hasil ${r.json?.archive?.number}`);
});
await tc("NUM-05", NUM("", "", ""), async () => {
  const rs = await Promise.all(Array.from({ length: 6 }, () => mk(u.bau)));
  const nums = rs.map((r) => r.json?.archive?.number).filter(Boolean);
  const seqs = nums.map(seqOf).sort((a, b) => a - b);
  const consecutive = seqs.every((s, i) => i === 0 || s === seqs[i - 1] + 1);
  rec("NUM-05", NUM("", "6 permintaan nomor bersamaan", "6 nomor unik dan berurutan, tanpa gagal", "Uji konkurensi"), nums.length === 6 && new Set(nums).size === 6 && consecutive, `${rs.map((r) => r.status).join(",")} → ${seqs.join(",")}`);
});
await tc("NUM-06", NUM("", "", ""), async () => {
  const r = await mk(u.bau, { unitId: U.FEB.id });
  rec("NUM-06", NUM("", "Admin BAU mengambil nomor untuk unit FEB", "403", "Matriks peran × aksi"), r.status === 403, short(r), r.ms);
});
await tc("NUM-07", NUM("", "", ""), async () => {
  const r = await mk(u.super, { unitId: U.FEB.id });
  rec("NUM-07", NUM("", "Super admin mengambil nomor untuk FEB", "201, kode FEB di nomor", "Matriks peran × aksi", "superadmin"), r.status === 201 && /FEB/.test(r.json?.archive?.number), short(r), r.ms);
});
for (const [id, field, val, want, desc, tek] of [
  ["NUM-08", "subject", "ab", 400, "Perihal 2 karakter (min-1)", "Nilai batas"],
  ["NUM-09", "subject", `${TAG}`.slice(0, 3), 201, "Perihal 3 karakter (min)", "Nilai batas"],
  ["NUM-10", "recipient", "a", 400, "Tujuan 1 karakter (min-1)", "Nilai batas"],
  ["NUM-11", "recipient", "ab", 201, "Tujuan 2 karakter (min)", "Nilai batas"],
  ["NUM-12", "date", "2026-13-45", 400, "Tanggal tidak valid", "Partisi ekuivalen (tidak valid)"],
  ["NUM-13", "unitId", "unit-tidak-ada", [400, 403, 404], "Unit tidak ada", "Partisi ekuivalen (tidak valid)"],
  ["NUM-14", "letterTypeId", "jenis-tidak-ada", [400, 404], "Jenis surat tidak ada", "Partisi ekuivalen (tidak valid)"],
  ["NUM-15", "externalRecipients", Array.from({ length: 31 }, (_, i) => `Penerima ${i}`), 400, "31 penerima luar (maks+1)", "Nilai batas"],
  ["NUM-16", "externalRecipients", Array.from({ length: 30 }, (_, i) => `Penerima ${i}`), 201, "30 penerima luar (maks)", "Nilai batas"],
  ["NUM-17", "externalRecipients", ["A"], 400, "Nama penerima luar 1 karakter", "Nilai batas"],
  ["NUM-18", "signer", "PRESIDEN", 400, "Nilai penanda tangan tidak dikenal", "Partisi ekuivalen (tidak valid)"],
  ["NUM-19", "direction", "SAMPING", 400, "Arah surat tidak dikenal", "Partisi ekuivalen (tidak valid)"],
]) {
  await tc(id, NUM("", "", ""), async () => {
    const over = { [field]: val };
    if (field === "subject" && want === 201) over.subject = "Uji"; // 3 chars, tagged via recipient below
    if (field === "subject" && want === 201) over.recipient = `${TAG} min3`;
    const r = await mk(u.bau, over);
    const ok = Array.isArray(want) ? want.includes(r.status) : r.status === want;
    rec(id, NUM("", desc, String(want), tek), ok, short(r), r.ms);
  });
}
{
  const r = await u.bau.post("/api/archives", "{rusak", { raw: true, headers: { "content-type": "application/json" } });
  rec("NUM-20", NUM("", "Body JSON rusak saat ambil nomor", "400, bukan 500", "Uji negatif"), r.status === 400, short(r), r.ms);
}
let xss;
await tc("NUM-21", NUM("", "", ""), async () => {
  const r = await mk(u.bau, { subject: `${TAG} <img src=x onerror=alert(1)><script>alert(2)</script>` });
  xss = r.json?.archive;
  rec("NUM-21", NUM("", "Perihal berisi kode HTML/script", "201 dan disimpan apa adanya (ditampilkan sebagai teks, dicek di uji UI)", "Uji keamanan (XSS)"), r.status === 201, short(r), r.ms);
});
await tc("NUM-22", NUM("", "", ""), async () => {
  const base = await mk(u.bau);
  const n = base.json.archive.number;
  const parts = n.split("/");
  parts[0] = `${parts[0]}.1`;
  const ins = await mk(u.bau, { isInsert: true, manualNumber: parts.join("/"), insertReason: "Uji sisipan otomatis", date: today });
  const next = await mk(u.bau);
  rec("NUM-22", NUM("", "Surat sisipan n.1 tidak memajukan nomor urut", "201 sisipan; nomor biasa berikutnya = n+1", "Transisi status (penghitung)"), ins.status === 201 && seqOf(next.json?.archive?.number) === seqOf(n) + 1, `${n} → sisipan ${ins.json?.archive?.number ?? ins.json?.error} → ${next.json?.archive?.number}`);
  const noReason = await mk(u.bau, { isInsert: true, manualNumber: `${seqOf(n)}.2/${parts.slice(1).join("/")}`, insertReason: "abc" });
  rec("NUM-23", NUM("", "Sisipan dengan alasan 3 karakter", "400", "Nilai batas"), noReason.status === 400, short(noReason), noReason.ms);
  const dup = await mk(u.bau, { isInsert: true, manualNumber: ins.json?.archive?.number, insertReason: "Uji nomor kembar" });
  rec("NUM-24", NUM("", "Sisipan memakai nomor sisipan yang sudah ada", "409 (nomor unik)", "Partisi ekuivalen (tidak valid)"), dup.status === 409, short(dup), dup.ms);
  // Sejak 19-12-2026 (T1): sisipan wajib <nomor sudah keluar>.<angka|huruf>; angka biasa ditolak
  // karena bisa bentrok dengan nomor otomatis dan memacetkan urutan.
  const plain = await mk(u.bau, { isInsert: true, manualNumber: n, insertReason: "Uji sisipan angka biasa" });
  rec("NUM-27", NUM("", "Sisipan berupa angka biasa (bukan n.1)", "400", "Partisi ekuivalen (tidak valid)"), plain.status === 400, short(plain), plain.ms);
  const noIns = await mk(u.bau, { manualNumber: `999/EKS/111/UNIGA/XII/2026` });
  rec("NUM-25", NUM("", "Nomor manual surat keluar tanpa tanda sisipan", "400", "Uji negatif"), noIns.status === 400, short(noIns), noIns.ms);
  const staffIns = await mk(u.staf, { unitId: U.FEB.id, isInsert: true, manualNumber: `1.${100 + Math.floor(Math.random() * 99000)}/EKS/FEB/UNIGA/XII/2026`, insertReason: "Uji staf sisipan" });
  // Keputusan 12-12-2026: staf boleh mengajukan sisipan sebagai DRAF (berlaku setelah disetujui Admin Unit).
  rec("NUM-26", NUM("", "Staf mengajukan surat sisipan → jadi draf menunggu persetujuan", "201 PENDING", "Matriks peran × aksi", "staf.feb"), staffIns.status === 201 && staffIns.json?.archive?.status === "PENDING", `${short(staffIns)} ${staffIns.json?.archive?.status ?? ""}`, staffIns.ms);
});

// ───────────────────────── D. Penanda tangan (tabel keputusan) ─────────────────────────
const SG = (desc, exp, peran = "admin.bau") => M("Penanda tangan", "KF-03", "Tabel keputusan", peran, desc, exp);
await tc("SGN-01", SG("", ""), async () => {
  const a = await mk(u.bau);
  const r0 = await mk(u.bau, { signer: "REKTOR" });
  const r1 = await mk(u.bau, { signer: "WR1" });
  const r2 = await mk(u.bau, { signer: "WR2" });
  const n = [a, r0, r1, r2].map((r) => r.json?.archive?.number);
  rec("SGN-01", SG("EKS 111 ditandatangani Rektor", "kode unit 111.0"), /\/EKS\/111\.0\/UNIGA\//.test(n[1]), n[1]);
  rec("SGN-02", SG("EKS 111 ditandatangani WR I", "kode unit 111.1"), /\/111\.1\//.test(n[2]), n[2]);
  rec("SGN-03", SG("EKS 111 ditandatangani WR II", "kode unit 111.2"), /\/111\.2\//.test(n[3]), n[3]);
  const s = n.map(seqOf);
  rec("SGN-04", SG("Satu penghitung untuk 111, 111.0, 111.1, 111.2", "nomor urut bersambung"), s.every((x, i) => i === 0 || x === s[i - 1] + 1), n.join(" | "));
});
for (const [id, code, signer, want] of [
  ["SGN-05", "SK", "REKTOR", 400],
  ["SGN-06", "SE", "REKTOR", 400],
  ["SGN-07", "MOU-TD", "REKTOR", 400],
  ["SGN-08", "SK", "WR1", 201],
  ["SGN-09", "ST", "REKTOR", 201],
]) {
  await tc(id, SG("", ""), async () => {
    if (!T[code]) return rec(id, SG(`${code} + ${signer}`, String(want)), null, `jenis ${code} tidak ada di demo`);
    const r = await mk(u.bau, { letterTypeId: T[code].id, signer });
    rec(id, SG(`${code} unit 111 ditandatangani ${signer}`, want === 400 ? "400 (harus nomor /UNIGA/)" : "201"), r.status === want, short(r), r.ms);
  });
}
await tc("SGN-10", SG("", ""), async () => {
  const r = await mk(u.mn, { unitId: U["012"].id, signer: "REKTOR" });
  rec("SGN-10", SG("Prodi 012 memilih penanda tangan Rektor", "400 (pilihan hanya untuk unit pola [UNIT]/UNIGA)", "admin.feb.mn"), r.status === 400, short(r), r.ms);
});
await tc("SGN-11", SG("", ""), async () => {
  const r = await mk(u.bau, { direction: "INCOMING", signer: "REKTOR", manualNumber: `UJI-IN-${Date.now()}`, externalSender: "Instansi uji" });
  rec("SGN-11", SG("Surat masuk dengan penanda tangan Rektor", "201, penanda tangan disimpan UNIT"), r.status === 201 && (r.json?.archive?.signer ?? "UNIT") === "UNIT", `${r.status} signer=${r.json?.archive?.signer}`, r.ms);
});

// ───────────────────────── E. Draf staf ─────────────────────────
const DR = (desc, exp, peran = "staf.feb", teknik = "Transisi status") => M("Draf staf", "KF-04", teknik, peran, desc, exp);
let d1, d2, d3;
await tc("DRF-01", DR("", ""), async () => {
  const r = await mk(u.staf, { unitId: U.FEB.id });
  d1 = r.json?.archive;
  rec("DRF-01", DR("Staf mengajukan draf nomor FEB", "201, PENDING, belum bernomor (DRAF-…)"), r.status === 201 && d1?.status === "PENDING" && /^DRAF-/.test(d1?.number ?? ""), `${r.status} ${d1?.status} ${d1?.number}`, r.ms);
  const x = await mk(u.staf, { unitId: U["111"].id });
  rec("DRF-02", DR("Staf FEB mengajukan draf untuk unit 111", "403", "staf.feb", "Matriks peran × aksi"), x.status === 403, short(x), x.ms);
  const a = await u.staf.patch(`/api/archives/${d1.id}`, { action: "APPROVE" });
  rec("DRF-03", DR("Staf menyetujui drafnya sendiri", "403", "staf.feb", "Matriks peran × aksi"), a.status === 403, short(a), a.ms);
  const b = await u.bau.patch(`/api/archives/${d1.id}`, { action: "APPROVE" });
  rec("DRF-04", DR("Admin BAU menyetujui draf FEB", "403", "admin.bau", "Matriks peran × aksi"), b.status === 403, short(b), b.ms);
  const c = await u.feb.patch(`/api/archives/${d1.id}`, { action: "APPROVE" });
  rec("DRF-05", DR("Admin FEB menyetujui draf", "200, nomor resmi FEB, PENDING_PROOF", "admin.feb"), c.status === 200 && /FEB/.test(c.json?.archive?.number ?? "") && c.json?.archive?.status === "PENDING_PROOF", `${c.status} ${c.json?.archive?.number} ${c.json?.archive?.status}`, c.ms);
  const again = await u.feb.patch(`/api/archives/${d1.id}`, { action: "APPROVE" });
  rec("DRF-06", DR("Menyetujui draf yang sudah disetujui", "Ditolak (400/409)", "admin.feb"), [400, 409].includes(again.status), short(again), again.ms);
  d2 = (await mk(u.staf, { unitId: U.FEB.id })).json?.archive;
  const rj = await u.feb.patch(`/api/archives/${d2.id}`, { action: "REJECT", rejectReason: "Uji tolak draf" });
  const g = await u.staf.get(`/api/archives/${d2.id}`);
  rec("DRF-07", DR("Admin FEB menolak draf", "200; draf hilang dari daftar (tidak memakai nomor)", "admin.feb"), rj.status === 200 && (g.status === 404 || g.json?.archive?.deletedAt), `${rj.status}; lalu GET ${g.status}`, rj.ms);
  d3 = (await mk(u.staf, { unitId: U.FEB.id })).json?.archive;
  const del = await u.staf.del(`/api/archives/${d3.id}`);
  rec("DRF-08", DR("Staf menghapus drafnya yang masih PENDING", "200"), del.status === 200, short(del), del.ms);
  const list = await u.staf.get("/api/archives?pageSize=200");
  const others = (list.json?.archives ?? []).filter((a) => a.unitId !== U.FEB.id && !(a.ccUnits ?? []).some((c) => c.code === "FEB"));
  rec("DRF-09", DR("Daftar arsip staf FEB", "Hanya surat FEB atau surat untuk FEB", "staf.feb", "Uji keamanan (IDOR)"), list.status === 200 && others.length === 0, `${list.json?.archives?.length} surat, ${others.length} milik unit lain${others[0] ? " mis. " + others[0].number : ""}`, list.ms);
});

// ───────────────────────── F. Bukti & pembatalan ─────────────────────────
const PV = (id, desc, exp, peran = "admin.bau", teknik = "Transisi status", keb = "KF-05") => M("Bukti & pembatalan", keb, teknik, peran, desc, exp);
await tc("PRF", PV("", "", ""), async () => {
  const a = (await mk(u.bau)).json.archive;
  const x = await u.feb.post(`/api/archives/${a.id}/proof`, { fileName: "uji.png", fileDataUrl: png });
  rec("PRF-01", PV("", "Admin FEB mengunggah bukti untuk surat 111", "403", "admin.feb", "Matriks peran × aksi"), x.status === 403, short(x), x.ms);
  const bad = await u.bau.post(`/api/archives/${a.id}/proof`, { fileName: "uji.html", fileDataUrl: "data:text/html;base64,PHNjcmlwdD4=" });
  rec("PRF-02", PV("", "Unggah bukti berkas HTML", "400 (hanya PDF/gambar)", "admin.bau", "Partisi ekuivalen (tidak valid)"), bad.status === 400, short(bad), bad.ms);
  const ok = await u.bau.post(`/api/archives/${a.id}/proof`, { fileName: "uji.png", fileDataUrl: png });
  rec("PRF-03", PV("", "Unggah bukti PNG pada surat Menunggu Bukti", "200, status ISSUED (Terbit)"), ok.status === 200 && ok.json?.archive?.status === "ISSUED", `${ok.status} ${ok.json?.archive?.status}`, ok.ms);
  // Demo stores proofs inline (no Drive), so /proof (not /proof/file) serves them.
  const f1 = await u.bau.get(`/api/archives/${a.id}/proof`);
  const f2 = await u.feb.get(`/api/archives/${a.id}/proof`);
  rec("PRF-04", PV("", "Membuka berkas bukti: pemilik vs unit lain", "pemilik 200, unit lain 403/404", "admin.bau/admin.feb", "Uji keamanan (IDOR)"), f1.status === 200 && [403, 404].includes(f2.status), `pemilik ${f1.status}, FEB ${f2.status}`);
  const v = await u.bau.post(`/api/archives/${a.id}/void`, { reason: "Uji batal surat terbit" });
  rec("VOD-01", PV("", "Membatalkan surat yang sudah Terbit", "Ditolak (409/400)", "admin.bau", "Transisi status", "KF-06"), [400, 409].includes(v.status), short(v), v.ms);
});
await tc("VOD", PV("", "", ""), async () => {
  const a = (await mk(u.bau)).json.archive;
  const s = await u.staf.post(`/api/archives/${a.id}/void`, { reason: "Uji batal oleh staf" });
  rec("VOD-02", PV("", "Staf membatalkan nomor", "403", "staf.feb", "Matriks peran × aksi", "KF-06"), s.status === 403, short(s), s.ms);
  const four = await u.bau.post(`/api/archives/${a.id}/void`, { reason: "abcd" });
  rec("VOD-03", PV("", "Alasan pembatalan 4 karakter (min-1)", "400", "admin.bau", "Nilai batas", "KF-06"), four.status === 400, short(four), four.ms);
  const five = await u.bau.post(`/api/archives/${a.id}/void`, { reason: "abcde" });
  rec("VOD-04", PV("", "Alasan pembatalan 5 karakter (min)", "200, status VOID", "admin.bau", "Nilai batas", "KF-06"), five.status === 200 && five.json?.archive?.status === "VOID", `${five.status} ${five.json?.archive?.status}`, five.ms);
  const twice = await u.bau.post(`/api/archives/${a.id}/void`, { reason: "batal lagi" });
  rec("VOD-05", PV("", "Membatalkan surat yang sudah dibatalkan", "409", "admin.bau", "Transisi status", "KF-06"), twice.status === 409, short(twice), twice.ms);
  const pf = await u.bau.post(`/api/archives/${a.id}/proof`, { fileName: "uji.png", fileDataUrl: png });
  const after = await u.bau.get(`/api/archives/${a.id}`);
  rec("VOD-06", PV("", "Unggah bukti ke surat yang dibatalkan", "Ditolak (400/409); status tetap VOID", "admin.bau", "Transisi status", "KF-06"), [400, 409].includes(pf.status) && after.json?.archive?.status === "VOID", `unggah ${pf.status}, status sesudahnya ${after.json?.archive?.status}`, pf.ms);
  const nx = (await mk(u.bau)).json?.archive;
  rec("VOD-07", PV("", "Nomor yang dibatalkan tidak dipakai ulang", "nomor berikutnya > nomor batal", "admin.bau", "Transisi status", "KF-06"), seqOf(nx?.number) > seqOf(a.number), `batal ${a.number} → baru ${nx?.number}`);
});

// ───────────────────────── G. Visibilitas lintas unit ─────────────────────────
const VS = (desc, exp, peran) => M("Visibilitas", "KNF-02", "Uji keamanan (IDOR)", peran, desc, exp);
await tc("VIS", VS("", "", ""), async () => {
  const a = (await mk(u.bau)).json.archive;
  const r = await u.feb.get(`/api/archives/${a.id}`);
  rec("VIS-01", VS("Admin FEB membuka surat 111 yang bukan untuknya", "403/404", "admin.feb"), [403, 404].includes(r.status), short(r), r.ms);
  const c = (await mk(u.bau, { ccUnitIds: [U.FEB.id] })).json.archive;
  const before = await u.feb.get(`/api/archives/${c.id}`);
  await u.bau.post(`/api/archives/${c.id}/proof`, { fileName: "uji.png", fileDataUrl: png });
  const after = await u.feb.get(`/api/archives/${c.id}`);
  rec("VIS-02", VS("Penerima di UNIGA (FEB) membuka surat sebelum dan sesudah Terbit", "sebelum: ditolak; sesudah: 200", "admin.feb"), [403, 404].includes(before.status) && after.status === 200, `sebelum ${before.status}, sesudah ${after.status}`);
  const n = await u.feb.get(`/api/archives/clxxxxxxxxxxxxxxxxxxxxxxx`);
  rec("VIS-03", VS("Membuka ID arsip yang tidak ada", "404", "admin.feb"), n.status === 404, short(n), n.ms);
  const e = await u.feb.get(`/api/archives/export?format=csv`);
  const leak = (e.text || "").split("\n").filter((l) => /\/111(\.\d)?\/UNIGA\//.test(l) && !/FEB/.test(l));
  rec("VIS-04", VS("Ekspor CSV oleh admin FEB", "200, tanpa surat unit 111 yang bukan untuk FEB", "admin.feb"), e.status === 200 && leak.length === 0, `${e.status}, ${leak.length} baris surat 111`, e.ms);
});

// ───────────────────────── H. Pengiriman ─────────────────────────
const DV = (desc, exp, peran = "admin.bau", teknik = "Transisi status") => M("Pengiriman", "KF-07", teknik, peran, desc, exp);
await tc("DLV", DV("", ""), async () => {
  const a = (await mk(u.bau, { ccUnitIds: [U["101"].id], externalRecipients: ["Wali Kota Uji", "LLDIKTI Uji"] })).json.archive;
  const path = `/api/archives/${a.id}/delivery`;
  const d0 = await u.bau.get(path);
  const s0 = d0.json?.delivery?.summary;
  rec("DLV-01", DV("Surat baru dengan 1 penerima UNIGA dan 2 penerima luar", "ringkasan 0/1 diterima, 0/2 terkirim"), s0?.internalTotal === 1 && s0?.externalTotal === 2 && s0.externalSent === 0, JSON.stringify(s0));
  const ext = d0.json.delivery.external;
  const pre = await u.bau.post(path, { action: "mark_sent", deliveryId: ext[0].id, method: "FISIK", sentAt: today });
  rec("DLV-02", DV("Tandai terkirim sebelum Terbit", "400"), pre.status === 400, short(pre), pre.ms);
  const cpre = await u.wr1.post(path, { action: "confirm_received" });
  rec("DLV-03", DV("Unit penerima konfirmasi sebelum Terbit", "403/400", "admin.wr1"), [400, 403].includes(cpre.status), short(cpre), cpre.ms);
  await u.bau.post(`/api/archives/${a.id}/proof`, { fileName: "uji.png", fileDataUrl: png });
  const fut = new Date(now.getTime() + 3 * 864e5).toISOString().slice(0, 10);
  const f = await u.bau.post(path, { action: "mark_sent", deliveryId: ext[0].id, method: "FISIK", sentAt: fut });
  rec("DLV-04", DV("Tanggal kirim di masa depan", "400", "admin.bau", "Nilai batas"), f.status === 400, short(f), f.ms);
  const bm = await u.bau.post(path, { action: "mark_sent", deliveryId: ext[0].id, method: "MERPATI", sentAt: today });
  rec("DLV-05", DV("Cara kirim tidak dikenal", "400", "admin.bau", "Partisi ekuivalen (tidak valid)"), bm.status === 400, short(bm), bm.ms);
  const ok = await u.bau.post(path, { action: "mark_sent", deliveryId: ext[0].id, method: "FISIK", sentAt: today, note: "diterima satpam" });
  rec("DLV-06", DV("Tandai terkirim (fisik, hari ini) setelah Terbit", "200, terkirim 1/2"), ok.status === 200 && ok.json?.delivery?.summary?.externalSent === 1, `${ok.status} ${JSON.stringify(ok.json?.delivery?.summary)}`, ok.ms);
  const other = await u.feb.post(path, { action: "mark_sent", deliveryId: ext[1].id, method: "EMAIL", sentAt: today });
  rec("DLV-07", DV("Admin FEB menandai pengiriman surat 111", "403", "admin.feb", "Matriks peran × aksi"), other.status === 403, short(other), other.ms);
  const feb = await u.feb.post(path, { action: "confirm_received" });
  rec("DLV-08", DV("Unit yang bukan penerima menekan Sudah diterima", "403", "admin.feb", "Matriks peran × aksi"), feb.status === 403, short(feb), feb.ms);
  const c1 = await u.wr1.post(path, { action: "confirm_received" });
  const g = await u.wr1.get(path);
  const row = g.json?.delivery?.internal?.find((i) => i.code === "101");
  rec("DLV-09", DV("Unit penerima (101) menekan Sudah diterima", "200; tanggal & nama penerima tercatat", "admin.wr1"), c1.status === 200 && !!row?.receivedAt && !!row?.receivedByName, `${c1.status} ${row?.receivedAt} ${row?.receivedByName}`, c1.ms);
  const c2 = await u.wr1.post(path, { action: "confirm_received" });
  rec("DLV-10", DV("Menekan Sudah diterima dua kali", "Ditolak (400/403/409)", "admin.wr1"), [400, 403, 409].includes(c2.status), short(c2), c2.ms);
  const pend1 = await u.super.get("/api/archives?delivery=pending&pageSize=200");
  const inPend1 = (pend1.json?.archives ?? []).some((x) => x.id === a.id);
  const rmSent = await u.bau.post(path, { action: "remove_external", deliveryId: ext[0].id });
  rec("DLV-11", DV("Menghapus penerima luar yang sudah terkirim", "400"), rmSent.status === 400, short(rmSent), rmSent.ms);
  const add = await u.bau.post(path, { action: "add_external", names: ["Penerima tambahan uji"] });
  const addId = add.json?.delivery?.external?.find((e) => e.name === "Penerima tambahan uji")?.id;
  const rm = await u.bau.post(path, { action: "remove_external", deliveryId: addId });
  rec("DLV-12", DV("Tambah lalu hapus penerima luar yang belum dikirim", "keduanya 200"), add.status === 200 && rm.status === 200, `tambah ${add.status} ${add.json?.error ?? ""}, hapus ${rm.status} ${rm.json?.error ?? ""}`);
  const ai = await u.bau.post(path, { action: "add_internal", unitIds: [U["102"].id] });
  rec("DLV-13", DV("Menambah unit penerima (102) setelah Terbit", "200, penerima UNIGA jadi 2"), ai.status === 200 && ai.json?.delivery?.summary?.internalTotal === 2, `${ai.status} ${ai.json?.error ?? JSON.stringify(ai.json?.delivery?.summary)}`, ai.ms);
  await u.bau.post(path, { action: "mark_sent", deliveryId: ext[1].id, method: "EMAIL", sentAt: today, note: "lldikti@uji" });
  await u.wr2.post(path, { action: "confirm_received" });
  const fin = await u.bau.get(path);
  const pend2 = await u.super.get("/api/archives?delivery=pending&pageSize=200");
  const inPend2 = (pend2.json?.archives ?? []).some((x) => x.id === a.id);
  const sm = fin.json?.delivery?.summary;
  rec("DLV-14", DV("Filter Belum terkirim/belum diterima sebelum dan sesudah semua tuntas", "awal masuk daftar; setelah lengkap keluar", "superadmin"), inPend1 && !inPend2 && sm?.externalSent === 2 && sm?.internalReceived === 2, `awal ${inPend1}, akhir ${inPend2}, ${JSON.stringify(sm)}`);
  const inc = (await mk(u.bau, { direction: "INCOMING", manualNumber: `UJI-IN-D-${Date.now()}`, externalSender: "Instansi uji" })).json?.archive;
  const di = await u.bau.post(`/api/archives/${inc.id}/delivery`, { action: "add_external", names: ["Siapa saja"] });
  rec("DLV-15", DV("Pengiriman pada surat masuk", "Ditolak (400)"), [400, 403].includes(di.status), short(di), di.ms);
  const gs = await u.staf.get(path);
  rec("DLV-16", DV("Staf FEB membuka data pengiriman surat 111", "403/404", "staf.feb", "Uji keamanan (IDOR)"), [403, 404].includes(gs.status), short(gs), gs.ms);
});

// ───────────────────────── I. Surat masuk & disposisi ─────────────────────────
const DS = (desc, exp, peran = "admin.bau", teknik = "Transisi status", keb = "KF-08") => M("Surat masuk & disposisi", keb, teknik, peran, desc, exp);
await tc("DSP", DS("", ""), async () => {
  const noSender = await mk(u.bau, { direction: "INCOMING", manualNumber: "UJI-1" });
  rec("INC-01", DS("Surat masuk tanpa pengirim", "400", "admin.bau", "Partisi ekuivalen (tidak valid)", "KF-09"), noSender.status === 400, short(noSender), noSender.ms);
  const noNum = await mk(u.bau, { direction: "INCOMING", externalSender: "Instansi uji" });
  rec("INC-02", DS("Surat masuk tanpa nomor dari pengirim", "400", "admin.bau", "Partisi ekuivalen (tidak valid)", "KF-09"), noNum.status === 400, short(noNum), noNum.ms);
  const num = `UJI/IN/${Date.now()}`;
  const inc = await mk(u.bau, { direction: "INCOMING", manualNumber: num, externalSender: "Dinas Pendidikan Uji" });
  rec("INC-03", DS("Mencatat surat masuk lengkap", "201, nomor sama persis dengan surat asli", "admin.bau", "Partisi ekuivalen (valid)", "KF-09"), inc.status === 201 && inc.json?.archive?.number === num, `${inc.status} ${inc.json?.archive?.number}`, inc.ms);
  const dupe = await mk(u.bau, { direction: "INCOMING", manualNumber: num, externalSender: "Dinas Pendidikan Uji" });
  rec("INC-04", DS("Mencatat surat masuk dengan nomor yang sama dua kali", "409 + pesan ramah", "admin.bau", "Partisi ekuivalen (tidak valid)", "KF-09"), dupe.status === 409, short(dupe), dupe.ms);
  const stIn = await mk(u.staf, { unitId: U.FEB.id, direction: "INCOMING", manualNumber: `UJI/IN/S/${Date.now()}`, externalSender: "Instansi" });
  // Keputusan 12-12-2026: staf boleh mencatat surat masuk sebagai DRAF.
  rec("INC-05", DS("Staf mencatat surat masuk → jadi draf menunggu persetujuan", "201 PENDING", "staf.feb", "Matriks peran × aksi", "KF-09"), stIn.status === 201 && stIn.json?.archive?.status === "PENDING", `${short(stIn)} ${stIn.json?.archive?.status ?? ""}`, stIn.ms);
  const id = inc.json.archive.id;
  const p = `/api/archives/${id}/dispositions`;
  const short3 = await u.bau.post(p, { toUnitId: U.FEB.id, instructions: "ok" });
  rec("DSP-01", DS("Disposisi dengan instruksi 2 karakter", "400", "admin.bau", "Nilai batas"), short3.status === 400, short(short3), short3.ms);
  const none = await u.bau.post(p, { instructions: "Mohon ditindaklanjuti" });
  rec("DSP-02", DS("Disposisi tanpa penerima", "400", "admin.bau", "Partisi ekuivalen (tidak valid)"), none.status === 400, short(none), none.ms);
  const sd = await u.staf.post(p, { toUnitId: U.FEB.id, instructions: "Mohon ditindaklanjuti" });
  rec("DSP-03", DS("Staf membuat disposisi", "403", "staf.feb", "Matriks peran × aksi"), sd.status === 403, short(sd), sd.ms);
  const ok = await u.bau.post(p, { toUnitId: U.FEB.id, instructions: "Mohon ditindaklanjuti (uji)" });
  const dId = ok.json?.disposition?.id;
  rec("DSP-04", DS("Disposisi surat masuk ke unit FEB", "201"), ok.status === 201 && !!dId, short(ok), ok.ms);
  const inbox = await u.feb.get("/api/dispositions");
  rec("DSP-05", DS("Disposisi muncul di kotak masuk admin FEB", "ada di daftar", "admin.feb"), (inbox.json?.dispositions ?? []).some((x) => x.id === dId), `${inbox.status}, ${inbox.json?.dispositions?.length} disposisi`, inbox.ms);
  const ga = await u.feb.get(`/api/archives/${id}`);
  rec("DSP-06", DS("Admin FEB membuka surat yang didisposisikan kepadanya", "200", "admin.feb", "Matriks peran × aksi"), ga.status === 200, short(ga), ga.ms);
  const w2 = await u.wr2.patch(`/api/dispositions/${dId}`, { status: "COMPLETED" });
  rec("DSP-07", DS("Unit lain (102) menyelesaikan disposisi FEB", "403", "admin.wr2", "Matriks peran × aksi"), w2.status === 403, short(w2), w2.ms);
  const ack = await u.feb.patch(`/api/dispositions/${dId}`, { status: "ACKNOWLEDGED" });
  const done = await u.feb.patch(`/api/dispositions/${dId}`, { status: "COMPLETED", note: "Sudah ditindaklanjuti" });
  rec("DSP-08", DS("Admin FEB: Diterima → Selesai", "200, 200, status COMPLETED", "admin.feb"), ack.status === 200 && done.status === 200 && (done.json?.disposition?.status ?? "COMPLETED") === "COMPLETED", `${ack.status} ${done.status} ${done.json?.disposition?.status ?? done.json?.error ?? ""}`);
  const bad = await u.feb.patch(`/api/dispositions/${dId}`, { status: "DIBUANG" });
  rec("DSP-09", DS("Status disposisi tidak dikenal", "400", "admin.feb", "Partisi ekuivalen (tidak valid)"), bad.status === 400, short(bad), bad.ms);
});

// ───────────────────────── J. Tiket bantuan ─────────────────────────
const TK = (desc, exp, peran = "staf.feb", teknik = "Nilai batas") => M("Tiket bantuan", "KF-11", teknik, peran, desc, exp);
await tc("TKT", TK("", ""), async () => {
  const t4 = await u.staf.post("/api/tickets", { title: "Uji1", description: "Deskripsi uji otomatis" });
  rec("TKT-01", TK("Judul tiket 4 karakter (min-1)", "400"), t4.status === 400, short(t4), t4.ms);
  const d9 = await u.staf.post("/api/tickets", { title: "Uji tiket", description: "123456789" });
  rec("TKT-02", TK("Deskripsi 9 karakter (min-1)", "400"), d9.status === 400, short(d9), d9.ms);
  const ok = await u.staf.post("/api/tickets", { title: "UJI12", description: `${TAG} tiket min` });
  const tid = ok.json?.ticket?.id;
  rec("TKT-03", TK("Judul 5 karakter, deskripsi ≥10 (min)", "201"), ok.status === 201, short(ok), ok.ms);
  const mine = await u.staf.get("/api/tickets");
  const foreign = (mine.json?.tickets ?? []).filter((t) => t.reporter?.email && !t.reporter.email.startsWith("staf.feb"));
  rec("TKT-04", TK("Staf melihat daftar tiket", "hanya tiketnya sendiri", "staf.feb", "Uji keamanan (IDOR)"), mine.status === 200 && foreign.length === 0, `${mine.status}, ${mine.json?.tickets?.length} tiket, ${foreign.length} milik orang lain`, mine.ms);
  const all = await u.super.get("/api/tickets");
  rec("TKT-05", TK("Super admin melihat tiket staf", "tiket baru ada di daftar", "superadmin", "Partisi ekuivalen"), (all.json?.tickets ?? []).some((t) => t.id === tid), `${all.status}, ${all.json?.tickets?.length} tiket`, all.ms);
});

// ───────────────────────── K. Laporan & ekspor ─────────────────────────
const RP = (desc, exp, peran = "superadmin", teknik = "Partisi ekuivalen") => M("Laporan & ekspor", "KF-10", teknik, peran, desc, exp);
{
  const c = await u.super.get("/api/archives/export?format=csv");
  rec("RPT-01", RP("Ekspor arsip CSV", "200, text/csv"), c.status === 200 && /csv/.test(c.headers.get("content-type") || ""), `${c.status} ${c.headers.get("content-type")}`, c.ms);
  const x = await u.super.get("/api/archives/export?format=xlsx");
  rec("RPT-02", RP("Ekspor arsip XLSX", "200, spreadsheet"), x.status === 200 && /sheet|excel|octet/.test(x.headers.get("content-type") || ""), `${x.status} ${x.headers.get("content-type")}`, x.ms);
  const a = await anon.get("/api/archives/export?format=csv");
  rec("RPT-03", RP("Ekspor tanpa login", "401", "anon", "Uji keamanan"), a.status === 401, short(a), a.ms);
  const l = await u.super.get(`/api/reports/letters/export?format=csv&dateFrom=2026-01-01&dateTo=${today}`);
  rec("RPT-04", RP("Laporan surat per periode (CSV)", "200"), l.status === 200, `${l.status} ${l.json?.error ?? l.headers.get("content-type")}`, l.ms);
  const ua = await u.staf.get(`/api/reports/user-activity/export?format=csv`);
  rec("RPT-05", RP("Staf mengunduh laporan aktivitas pengguna", "403", "staf.feb", "Matriks peran × aksi"), ua.status === 403, short(ua), ua.ms);
}

// ───────────────────────── L. Publik & non-fungsional ─────────────────────────
const NF = (id, desc, exp, keb = "KNF-04", teknik = "Uji non-fungsional") => M("Non-fungsional", keb, teknik, "anon", desc, exp);
{
  const p = await anon.get("/publik/sk");
  rec("PUB-01", M("Publik", "KF-12", "Partisi ekuivalen", "anon", "Halaman pencarian SK publik tanpa login", "200"), p.status === 200, p.status, p.ms);
  const q = await anon.get("/api/publik/sk?q=panitia");
  const leaks = JSON.stringify(q.json ?? {}).match(/fileDataUrl|passwordHash|email/g);
  rec("PUB-02", M("Publik", "KF-12", "Uji keamanan", "anon", "API SK publik", "200, tanpa data sensitif (berkas, email)"), q.status === 200 && !leaks, `${q.status}, kolom sensitif: ${leaks ?? "tidak ada"}`, q.ms);
  const h = await anon.get("/api/health");
  rec("NFR-01", NF("", "Cek kesehatan /api/health", "200 < 1 detik", "KNF-05"), h.status === 200 && h.ms < 1000, `${h.status} ${h.ms} ms`, h.ms);
  const times = [];
  for (let i = 0; i < 5; i++) times.push((await u.super.get("/api/archives?pageSize=50")).ms);
  times.sort((a, b) => a - b);
  rec("NFR-02", M("Non-fungsional", "KNF-04", "Uji kinerja", "superadmin", "Waktu muat daftar arsip (50 baris, 5×)", "median < 1,5 detik"), times[2] < 1500, `median ${times[2]} ms (${times.join(", ")})`);
  const home = await anon.get("/login");
  const hd = home.headers;
  const sec = {
    hsts: !!hd.get("strict-transport-security"),
    nosniff: hd.get("x-content-type-options") === "nosniff",
    frame: !!hd.get("x-frame-options") || /frame-ancestors/.test(hd.get("content-security-policy") || ""),
    referrer: !!hd.get("referrer-policy"),
  };
  rec("NFR-03", M("Non-fungsional", "KNF-01", "Uji keamanan", "anon", "Header keamanan HTTP", "HSTS, nosniff, anti-iframe, referrer-policy"), Object.values(sec).every(Boolean), JSON.stringify(sec));
  const big = await u.super.get("/api/archives?pageSize=100000");
  rec("NFR-04", M("Non-fungsional", "KNF-03", "Nilai batas", "superadmin", "pageSize=100000", "200, dibatasi ≤ 200 baris"), big.status === 200 && (big.json?.archives?.length ?? 0) <= 200, `${big.status}, ${big.json?.archives?.length} baris`, big.ms);
  const neg = await u.super.get("/api/archives?page=-5&pageSize=abc");
  rec("NFR-05", M("Non-fungsional", "KNF-03", "Nilai batas", "superadmin", "page=-5, pageSize=abc", "200 (nilai dinormalkan), bukan 500"), neg.status === 200, neg.status, neg.ms);
  const cron = await anon.get("/api/cron/mark-overdue");
  rec("NFR-06", M("Non-fungsional", "KNF-01", "Uji keamanan", "anon", "Memanggil cron tanpa token", "401/403"), [401, 403].includes(cron.status), short(cron), cron.ms);
  const bodies = [];
  for (const path of ["/api/archives", "/api/tickets", "/api/units"]) {
    const r = await u.super.post(path, "{rusak", { raw: true, headers: { "content-type": "application/json" } });
    bodies.push(`${path} ${r.status} ${JSON.stringify(r.json ?? r.text).slice(0, 80)}`);
  }
  const leak = bodies.some((b) => /prisma|stack|at \w+ \(|Invalid `/i.test(b) || / 500 /.test(b));
  rec("NFR-07", M("Non-fungsional", "KNF-03", "Uji negatif", "superadmin", "Pesan galat tidak membocorkan detail teknis", "400 dengan pesan Indonesia, tanpa jejak Prisma/stack"), !leak, bodies.join(" | "));
  const wrong = await u.super.req("PUT", "/api/archives", {});
  rec("NFR-08", M("Non-fungsional", "KNF-03", "Uji negatif", "superadmin", "Metode HTTP tidak didukung (PUT /api/archives)", "405"), wrong.status === 405, wrong.status, wrong.ms);
}

// Rate limit last: repeated failed logins for a non-existent address.
{
  let got429 = false;
  let n = 0;
  for (; n < 15 && !got429; n++) {
    const r = await anon.post("/api/auth/login", { email: "tidak.ada.ratelimit@unigamalang.ac.id", password: `salah${n}` });
    if (r.status === 429) got429 = true;
  }
  rec("NFR-09", M("Non-fungsional", "KNF-01", "Uji keamanan (brute force)", "anon", "Login gagal berulang ke satu akun", "Dibatasi (429) sebelum 15 percobaan"), got429, got429 ? `429 setelah ${n} percobaan` : "tidak ada 429 dalam 15 percobaan");
}

writeFileSync(OUT, JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), results }, null, 2));
const sum = results.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {});
console.log("\nRINGKASAN", sum, "→", OUT);
