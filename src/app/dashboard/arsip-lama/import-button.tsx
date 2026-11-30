"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ImportResult = {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  keptEdited: number;
  hiddenCount: number;
};

// One-click trigger for src/lib/legacy-import.ts, run server-side (see
// /api/legacy-decrees/import for why). Idempotent; rows already edited in the
// app are left alone (keptEdited).
export function ImportButton() {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setState("loading");
    setError(null);
    try {
      const res = await fetch("/api/legacy-decrees/import", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menjalankan impor");
      setResult(json);
      setState("done");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
      setState("error");
    }
  }

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="flex flex-col items-start gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">Impor / Sinkronkan Data SK BP3M</p>
          <p className="text-sm text-muted-foreground">
            Mengisi Arsip Lama dengan rekap SK BP3M 1987–2026. Aman diklik berkali-kali: data yang
            sudah ada tidak dobel, dan baris yang sudah diubah di aplikasi tidak ditimpa.
          </p>
          {state === "done" && result && (
            <p className="mt-2 text-sm font-medium text-emerald-600">
              Selesai — {result.total} data diproses ({result.created} baru, {result.updated}{" "}
              diperbarui), {result.hiddenCount} baris disembunyikan otomatis dari publik, tidak
              ditimpa karena sudah diubah di aplikasi: {result.keptEdited}.
            </p>
          )}
          {state === "error" && error && (
            <p className="mt-2 text-sm font-medium text-destructive">Gagal: {error}</p>
          )}
        </div>
        <Button onClick={run} disabled={state === "loading"} className="shrink-0">
          {state === "loading" ? "Sedang memproses..." : "Jalankan Impor"}
        </Button>
      </CardContent>
    </Card>
  );
}
