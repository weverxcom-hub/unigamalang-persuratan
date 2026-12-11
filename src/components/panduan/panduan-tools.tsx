"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, HelpCircle, Search, X } from "lucide-react";

/**
 * Reading aids for the long guide page, aimed at older, non-technical staff:
 * a sticky search box, a text-size switch, a floating "Bantuan" panel with
 * common questions, and a button back to the table of contents.
 *
 * Search runs in the browser over every element marked `data-cari` inside
 * `#panduan-root`, so new sections become searchable just by adding the
 * attribute. Nothing is sent anywhere.
 */

interface Entry {
  id: string;
  title: string;
  crumb: string;
  text: string;
}

export interface QuickQuestion {
  q: string;
  id: string;
}

// Everyday words people type, mapped to the words the guide uses.
const SYNONYMS: Record<string, string> = {
  telat: "sisipan terlambat",
  ttd: "ditandatangani penanda tangan titik",
  kirim: "pengiriman terkirim",
  terkirim: "pengiriman terkirim",
  dikirim: "pengiriman terkirim",
  diterima: "pengiriman diterima",
  terima: "pengiriman diterima",
  wa: "pengiriman whatsapp",
  whatsapp: "pengiriman whatsapp",
  tembusan: "penerima uniga pengiriman",
  tandatangan: "ditandatangani penanda tangan titik",
  rektor: "rektor ditandatangani titik uniga",
  warek: "wakil rektor ditandatangani titik",
  titik: "titik penanda tangan sisipan",
  terlambat: "sisipan terlambat",
  mundur: "sisipan",
  lupa: "kata sandi lupa",
  password: "kata sandi",
  sandi: "kata sandi",
  login: "masuk akun",
  daftar: "akun masuk",
  salah: "batalkan salah",
  batal: "batalkan",
  hapus: "batalkan",
  void: "batalkan",
  undangan: "undangan int eks",
  peringatan: "spg peringatan",
  teguran: "spg peringatan",
  tugas: "st tugas",
  keputusan: "sk keputusan",
  edaran: "se edaran",
  pengumuman: "se pengumuman",
  peraturan: "se peraturan",
  keterangan: "skt keterangan",
  pernyataan: "sp pernyataan",
  kuasa: "sku kuasa",
  mou: "mou kesepahaman",
  kontrak: "pks-mt kontrak vendor",
  vendor: "pks-mt vendor",
  kerjasama: "pks mou kerja sama",
  bukti: "unggah bukti",
  upload: "unggah bukti",
  scan: "unggah bukti",
  foto: "unggah bukti",
  rekomendasi: "eks rekomendasi",
  internal: "int internal",
  eksternal: "eks luar",
  luar: "eks luar",
  disposisi: "disposisi",
  prodi: "program studi kode prodi",
  fakultas: "fakultas",
  kode: "kode",
  staf: "staf",
  admin: "admin unit",
};

function normalise(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\p{N}\-\s]/gu, " ").replace(/\s+/g, " ").trim();
}

function buildIndex(): Entry[] {
  const root = document.getElementById("panduan-root");
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>("[data-cari]"))
    .filter((el) => el.id)
    .map((el) => ({
      id: el.id,
      title: el.dataset.cari ?? "",
      crumb: el.dataset.crumb ?? "",
      text: normalise(el.innerText || el.textContent || ""),
    }));
}

function search(index: Entry[], query: string): (Entry & { snippet: string })[] {
  const words = normalise(query).split(" ").filter((w) => w.length >= 2);
  if (words.length === 0) return [];
  const terms = new Set<string>();
  for (const w of words) {
    terms.add(w);
    for (const extra of (SYNONYMS[w] ?? "").split(" ")) if (extra) terms.add(extra);
  }
  const scored = index
    .map((e) => {
      const title = normalise(e.title);
      let score = 0;
      for (const t of terms) {
        if (title === t || title.startsWith(`${t} `)) score += 12;
        else if (title.includes(t)) score += 6;
        if (e.text.includes(t)) score += 1;
      }
      // Every typed word found somewhere: the entry really is about the question.
      if (words.every((w) => e.text.includes(w) || title.includes(w))) score += 4;
      return { e, score };
    })
    .filter((r) => r.score > 0);
  // A section contains all of its sub-entries; when a sub-entry matches, show
  // that instead of the whole section, so the same text is not listed twice.
  const crumbs = new Set(scored.map((r) => r.e.crumb).filter(Boolean));
  const ranked = scored
    .filter((r) => !crumbs.has(r.e.title))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  return ranked.map(({ e }) => {
    const hit = words.map((w) => e.text.indexOf(w)).find((i) => i >= 0) ?? 0;
    const start = Math.max(0, hit - 40);
    const snippet = `${start > 0 ? "… " : ""}${e.text.slice(start, start + 120)}…`;
    return { ...e, snippet };
  });
}

/** Scroll to an entry, opening a closed FAQ item, and highlight it briefly. */
export function goTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const details = el.tagName === "DETAILS" ? (el as HTMLDetailsElement) : el.closest("details");
  if (details) details.open = true;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
  el.classList.remove("panduan-sorot");
  void el.offsetWidth;
  el.classList.add("panduan-sorot");
  window.setTimeout(() => el.classList.remove("panduan-sorot"), 2600);
}

function useIndex() {
  const [index, setIndex] = useState<Entry[]>([]);
  useEffect(() => setIndex(buildIndex()), []);
  return index;
}

function Results({ results, onPick }: { results: ReturnType<typeof search>; onPick: () => void }) {
  return (
    <ul className="space-y-2">
      {results.map((r) => (
        <li key={r.id}>
          <button
            type="button"
            onClick={() => {
              onPick();
              goTo(r.id);
            }}
            className="w-full rounded-lg border bg-card p-3 text-left hover:border-primary hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {r.crumb && <span className="block text-xs text-muted-foreground">{r.crumb}</span>}
            <span className="block font-semibold text-primary">{r.title}</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">{r.snippet}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const SIZES = ["", "18px", "20px"] as const;
const SIZE_KEY = "panduan-ukuran-huruf";

export function PanduanToolbar({ inApp }: { inApp: boolean }) {
  const index = useIndex();
  const [q, setQ] = useState("");
  const [size, setSize] = useState(0);
  const results = useMemo(() => search(index, q), [index, q]);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(SIZE_KEY) ?? "0");
      if (saved > 0 && saved < SIZES.length) setSize(saved);
    } catch {
      /* storage blocked: keep the default size */
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = SIZES[size];
    try {
      localStorage.setItem(SIZE_KEY, String(size));
    } catch {
      /* ignore */
    }
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [size]);

  // Close the result list when tapping elsewhere.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setQ((v) => (v ? "" : v));
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <div
      ref={boxRef}
      className={`sticky ${inApp ? "top-14" : "top-0"} z-30 -mx-1 rounded-b-lg border-b bg-background/95 px-1 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/85`}
    >
      <style>{`
        .panduan-sorot { outline: 3px solid hsl(var(--primary)); outline-offset: 6px; border-radius: 8px;
          background-color: hsl(var(--primary) / 0.06); transition: outline-color 2s, background-color 2s; }
      `}</style>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 basis-full sm:flex-1 sm:basis-0">
          <span className="sr-only">Cari di panduan</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) {
                goTo(results[0].id);
                setQ("");
              }
              if (e.key === "Escape") setQ("");
            }}
            placeholder="Cari: surat tugas, nomor terlambat, lupa kata sandi…"
            className="h-12 w-full rounded-lg border-2 border-primary/40 bg-background pl-10 pr-3 text-base focus:border-primary focus:outline-none"
          />
        </label>
        <a
          href="#daftar-isi"
          onClick={(e) => {
            e.preventDefault();
            goTo("daftar-isi");
          }}
          className="inline-flex h-12 items-center rounded-lg border px-3 text-sm font-medium hover:bg-muted"
        >
          Daftar isi
        </a>
        <div className="inline-flex h-12 items-center rounded-lg border" role="group" aria-label="Ukuran huruf">
          {["A", "A+", "A++"].map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setSize(i)}
              aria-pressed={size === i}
              title={["Huruf normal", "Huruf besar", "Huruf sangat besar"][i]}
              className={`h-full px-3 font-semibold ${size === i ? "bg-primary text-primary-foreground" : "hover:bg-muted"} ${i === 0 ? "rounded-l-lg" : ""} ${i === 2 ? "rounded-r-lg" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {q.trim().length >= 2 && (
        <div className="mt-2 max-h-[60vh] overflow-y-auto rounded-lg border bg-background p-2 shadow-lg">
          {results.length ? (
            <>
              <p className="px-1 pb-2 text-sm text-muted-foreground">Klik salah satu untuk langsung menuju bagiannya.</p>
              <Results results={results} onPick={() => setQ("")} />
            </>
          ) : (
            <p className="p-2 text-sm">
              Tidak ditemukan. Coba kata lain, misalnya <em>tugas</em>, <em>sisipan</em>, atau <em>kode unit</em>, atau buka{" "}
              <button type="button" className="font-medium text-primary underline" onClick={() => goTo("daftar-isi")}>
                Daftar isi
              </button>
              .
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function PanduanHelp({ quick, inApp }: { quick: QuickQuestion[]; inApp: boolean }) {
  const index = useIndex();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [showTop, setShowTop] = useState(false);
  const results = useMemo(() => search(index, q), [index, q]);

  // "Back to contents" appears once the table of contents is off screen.
  useEffect(() => {
    const toc = document.getElementById("daftar-isi");
    if (!toc || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setShowTop(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    io.observe(toc);
    return () => io.disconnect();
  }, []);

  const pick = useCallback((id: string) => {
    setOpen(false);
    setQ("");
    window.setTimeout(() => goTo(id), 50);
  }, []);

  return (
    <>
      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2 print:hidden">
        {showTop && !open && (
          <button
            type="button"
            onClick={() => goTo("daftar-isi")}
            className="inline-flex items-center gap-2 rounded-full border bg-background px-4 py-3 text-sm font-semibold shadow-lg hover:bg-muted"
          >
            <ArrowUp className="h-5 w-5" /> Daftar isi
          </button>
        )}
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3.5 text-base font-semibold text-primary-foreground shadow-xl hover:bg-primary/90"
          >
            <HelpCircle className="h-6 w-6" /> Bantuan
          </button>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/30 sm:p-4 print:hidden" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="Bantuan panduan"
            className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-background shadow-2xl sm:max-w-md sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b p-4">
              <p className="text-lg font-semibold">Ada yang bisa dibantu?</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted"
              >
                <X className="h-4 w-4" /> Tutup
              </button>
            </div>
            <div className="space-y-3 overflow-y-auto p-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Ketik pertanyaan atau kata kunci</span>
                <input
                  autoFocus
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && results[0] && pick(results[0].id)}
                  placeholder="Misalnya: kode surat undangan"
                  className="h-12 w-full rounded-lg border-2 border-primary/40 px-3 text-base focus:border-primary focus:outline-none"
                />
              </label>
              {q.trim().length >= 2 ? (
                results.length ? (
                  <Results results={results} onPick={() => setOpen(false)} />
                ) : (
                  <p className="text-sm">Belum ketemu. Coba kata lain, atau pilih pertanyaan di bawah.</p>
                )
              ) : null}
              <div>
                <p className="mb-2 text-sm font-medium text-muted-foreground">Pertanyaan yang sering ditanyakan</p>
                <ul className="space-y-2">
                  {quick.map((x) => (
                    <li key={x.id + x.q}>
                      <button
                        type="button"
                        onClick={() => pick(x.id)}
                        className="w-full rounded-lg border p-3 text-left font-medium hover:border-primary hover:bg-primary/5"
                      >
                        {x.q} <span className="text-primary">→</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-muted/60 p-3 text-sm">
                <p className="font-semibold">Masih bingung?</p>
                {inApp ? (
                  <p>
                    Klik <strong>Laporkan Masalah</strong> di bagian atas halaman dan tulis pertanyaan Anda, atau hubungi BAU.
                    Jawaban muncul di menu <strong>Laporan Saya</strong>.
                  </p>
                ) : (
                  <p>Hubungi Admin Unit di fakultas atau unit Anda, atau Super Admin di BAU.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
