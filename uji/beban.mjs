// Uji beban (stress test) untuk situs DEMO saja.
//
//   PERSURATAN_DEMO_URL=… PERSURATAN_DEMO_PASSWORD=… node uji/beban.mjs hasil-beban.json [tahap]
//
// tahap (opsional) = daftar "pengguna:detik" dipisah koma, bawaan
// "10:60,30:60,60:60,100:45". Setiap pengguna maya berulang kali memilih
// tindakan acak berbobot (buka daftar surat, dashboard, API daftar, buat
// nomor, ...) dengan jeda 0,2–0,8 detik. Nomor yang dibuat diberi perihal
// "Contoh demo: UJI BEBAN" lalu diperiksa: tidak boleh ada nomor kembar dan
// urutan per (unit, jenis) harus berurutan tanpa lompatan.
import { writeFileSync } from "node:fs";

const BASE = (process.env.PERSURATAN_DEMO_URL || "").replace(/\/$/, "");
const PW = process.env.PERSURATAN_DEMO_PASSWORD;
if (!BASE.includes("persuratan-demo") || !PW) {
  console.error("Menolak: hanya untuk situs demo (PERSURATAN_DEMO_URL) dan butuh password demo.");
  process.exit(2);
}
const OUT = process.argv[2] || "hasil-beban.json";
const STAGES = (process.argv[3] || "10:60,30:60,60:60,100:45").split(",").map((s) => {
  const [vu, sec] = s.split(":").map(Number);
  return { vu, sec };
});
const TAG = "Contoh demo: UJI BEBAN";
const TIMEOUT_MS = 30000;

class Client {
  constructor(email) {
    this.email = email;
    this.cookie = "";
  }
  async req(method, path, body) {
    const h = {};
    if (this.cookie) h.cookie = this.cookie;
    if (method !== "GET") h.origin = BASE;
    if (body !== undefined) h["content-type"] = "application/json";
    const t0 = performance.now();
    try {
      const res = await fetch(BASE + path, {
        method,
        headers: h,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      for (const c of res.headers.getSetCookie?.() ?? []) {
        const kv = c.split(";")[0];
        if (kv.startsWith("unigamalang_session=") && !/=$/.test(kv)) this.cookie = kv;
      }
      const ct = res.headers.get("content-type") || "";
      const json = ct.includes("json") ? await res.json().catch(() => null) : (await res.arrayBuffer(), null);
      return { status: res.status, json, ms: performance.now() - t0 };
    } catch (e) {
      return { status: e.name === "TimeoutError" ? "TIMEOUT" : "NETERR", json: null, ms: performance.now() - t0, err: e.message };
    }
  }
}

const accounts = {
  super: "superadmin",
  bau: "admin.bau",
  wr1: "admin.wr1",
  wr2: "admin.wr2",
  feb: "admin.feb",
  mn: "admin.feb.mn",
  staf: "staf.feb",
};
const C = {};
for (const [k, name] of Object.entries(accounts)) {
  C[k] = new Client(`${name}@unigamalang.ac.id`);
  const r = await C[k].req("POST", "/api/auth/login", { email: C[k].email, password: PW });
  if (r.status !== 200) {
    console.error(`Login ${name} gagal: ${r.status}`);
    process.exit(1);
  }
}
const units = (await C.super.req("GET", "/api/units")).json.units;
const U = Object.fromEntries(units.map((u) => [u.code, u]));
const lt = (await C.super.req("GET", "/api/letter-types")).json;
const types = lt.letterTypes ?? lt;
const T = {};
for (const t of types) if (!T[t.code] || !t.unitId) T[t.code] = t;
const makers = [
  ["bau", "111"],
  ["wr1", "101"],
  ["wr2", "102"],
  ["feb", "FEB"],
  ["mn", "012"],
].filter(([, code]) => U[code]);
const readers = Object.keys(C);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const created = [];
const actions = [
  [30, "halaman daftar surat", (c) => C[c].req("GET", "/dashboard/archives")],
  [10, "halaman dashboard", (c) => C[c].req("GET", "/dashboard")],
  [5, "halaman buat nomor", (c) => C[c].req("GET", "/dashboard/generate")],
  [20, "API daftar surat", (c) => C[c].req("GET", "/api/archives?pageSize=50")],
  [8, "API cari surat", (c) => C[c].req("GET", `/api/archives?pageSize=50&q=${pick(["EKS", "surat", "uji", "2026"])}`)],
  [7, "API unit + jenis", async (c) => {
    const a = await C[c].req("GET", "/api/units");
    if (a.status !== 200) return a;
    return C[c].req("GET", "/api/letter-types");
  }],
  [5, "API sesi", (c) => C[c].req("GET", "/api/auth/me")],
  [15, "buat nomor", async () => {
    const [who, code] = pick(makers);
    const type = pick(["EKS", "INT"]);
    const r = await C[who].req("POST", "/api/archives", {
      unitId: U[code].id,
      letterTypeId: T[type].id,
      subject: `${TAG} ${Math.random().toString(36).slice(2, 7)}`,
      recipient: "Penerima uji beban",
      direction: "OUTGOING",
    });
    if (r.status === 201 && r.json?.archive) {
      created.push({ unit: code, type, number: r.json.archive.number, seq: r.json.archive.sequenceNumber });
    }
    return r;
  }],
];
const totalW = actions.reduce((s, a) => s + a[0], 0);
function chooseAction() {
  let x = Math.random() * totalW;
  for (const a of actions) if ((x -= a[0]) < 0) return a;
  return actions[0];
}

const samples = [];
async function vuLoop(stage, until) {
  while (Date.now() < until) {
    const [, name, fn] = chooseAction();
    const r = await fn(pick(readers));
    const ok = name === "buat nomor" ? r.status === 201 : r.status === 200;
    samples.push({ stage, action: name, status: r.status, ms: Math.round(r.ms), ok, t: Date.now() });
    await new Promise((res) => setTimeout(res, 200 + Math.random() * 600));
  }
}

const pct = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
function summarise(rows) {
  const ms = rows.map((r) => r.ms);
  const statuses = {};
  for (const r of rows) statuses[r.status] = (statuses[r.status] || 0) + 1;
  return {
    permintaan: rows.length,
    gagal: rows.filter((r) => !r.ok).length,
    p50: pct(ms, 50),
    p95: pct(ms, 95),
    p99: pct(ms, 99),
    maks: Math.max(0, ...ms),
    status: statuses,
  };
}

// Warm-up so the first stage does not measure cold starts only.
for (let i = 0; i < 3; i++) await C.bau.req("GET", "/dashboard/archives");

const stageResults = [];
for (const [i, st] of STAGES.entries()) {
  const label = `${st.vu} pengguna`;
  const start = Date.now();
  const until = start + st.sec * 1000;
  console.log(`Tahap ${i + 1}: ${label} selama ${st.sec} dtk …`);
  await Promise.all(Array.from({ length: st.vu }, () => vuLoop(label, until)));
  const rows = samples.filter((s) => s.stage === label);
  const sum = { tahap: label, detik: st.sec, rps: +(rows.length / ((Date.now() - start) / 1000)).toFixed(1), ...summarise(rows) };
  stageResults.push(sum);
  console.log(
    `  ${sum.permintaan} permintaan (${sum.rps}/dtk), gagal ${sum.gagal} (${((100 * sum.gagal) / Math.max(1, sum.permintaan)).toFixed(1)}%), p50 ${sum.p50} ms, p95 ${sum.p95} ms, p99 ${sum.p99} ms, maks ${sum.maks} ms, status ${JSON.stringify(sum.status)}`
  );
  if (sum.gagal / Math.max(1, sum.permintaan) > 0.2) {
    console.log("  Gagal > 20% — tahap berikutnya dibatalkan.");
    break;
  }
}

const perAction = {};
for (const [, name] of actions) perAction[name] = summarise(samples.filter((s) => s.action === name));

// Numbering integrity.
const dupNumbers = created.length - new Set(created.map((c) => c.number)).size;
const groups = {};
for (const c of created) (groups[`${c.unit}/${c.type}`] ||= []).push(c.seq);
const gaps = [];
for (const [k, seqs] of Object.entries(groups)) {
  const s = [...seqs].sort((a, b) => a - b);
  const dupSeq = s.length - new Set(s).size;
  const span = s[s.length - 1] - s[0] + 1;
  if (dupSeq || span !== s.length) gaps.push({ grup: k, dibuat: s.length, rentang: span, kembar: dupSeq });
}
const integrity = { nomorDibuat: created.length, nomorKembar: dupNumbers, grup: Object.keys(groups).length, grupTidakBerurutan: gaps };
console.log("Integritas nomor:", JSON.stringify(integrity));
console.log("Per tindakan:");
for (const [k, v] of Object.entries(perAction)) console.log(`  ${k.padEnd(22)} n=${v.permintaan} gagal=${v.gagal} p50=${v.p50} p95=${v.p95} maks=${v.maks}`);

const errors = samples.filter((s) => !s.ok).slice(0, 50);
writeFileSync(OUT, JSON.stringify({ base: BASE, waktu: new Date().toISOString(), tahap: stageResults, perTindakan: perAction, integritas: integrity, contohGagal: errors }, null, 2));
console.log("Hasil →", OUT);
