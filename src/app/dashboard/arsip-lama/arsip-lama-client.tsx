"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { formatDate } from "@/lib/utils";

type Row = {
  id: string;
  nomor: string;
  tanggal: string | null;
  tanggalRaw: string;
  perihal: string;
  unitCode: string | null;
  unitName: string | null;
  jenis: string | null;
  direction: "OUTGOING" | "INCOMING";
  hasFile: boolean;
  confidential: boolean;
  isPublic: boolean;
  source: string;
  withdrawn: boolean;
};

const ALL = "__all__";
const PAGE_SIZE = 25;

export function ArsipLamaClient({
  units,
  letterTypes,
  isSuperAdmin,
  canCreate,
}: {
  units: { id: string; code: string; name: string }[];
  letterTypes: { id: string; name: string }[];
  isSuperAdmin: boolean;
  canCreate: boolean;
}) {
  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const [noDate, setNoDate] = useState(false);
  const [unitId, setUnitId] = useState(ALL);
  const [letterTypeId, setLetterTypeId] = useState(ALL);
  const [direction, setDirection] = useState(ALL);
  const [hasFile, setHasFile] = useState(ALL);
  const [withdrawn, setWithdrawn] = useState(false);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filterKey = [q, year, noDate, unitId, letterTypeId, direction, hasFile, withdrawn].join("|");

  useEffect(() => {
    setPage(1);
  }, [filterKey]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (noDate) params.set("year", "none");
    else if (/^\d{4}$/.test(year)) params.set("year", year);
    if (unitId !== ALL) params.set("unitId", unitId);
    if (letterTypeId !== ALL) params.set("letterTypeId", letterTypeId);
    if (direction !== ALL) params.set("direction", direction);
    if (hasFile !== ALL) params.set("hasFile", hasFile);
    if (withdrawn) params.set("withdrawn", "1");
    params.set("page", String(page));
    params.set("pageSize", String(PAGE_SIZE));

    let cancelled = false;
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);
      fetch(`/api/arsip-lama?${params.toString()}`)
        .then((res) => {
          if (!res.ok) throw new Error();
          return res.json();
        })
        .then((json: { rows: Row[]; total: number }) => {
          if (cancelled) return;
          setRows(json.rows);
          setTotal(json.total);
        })
        .catch(() => {
          if (!cancelled) setError("Gagal memuat data. Coba lagi.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [filterKey, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            placeholder="Cari nomor, perihal, atau pengirim/tujuan"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="sm:max-w-md"
          />
          {canCreate && (
            <Button asChild>
              <Link href="/dashboard/arsip-lama/baru">
                <Plus className="mr-1 h-4 w-4" /> Tambah surat lama
              </Link>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2">
            <Input
              type="number"
              inputMode="numeric"
              placeholder="Tahun"
              value={year}
              disabled={noDate}
              onChange={(e) => setYear(e.target.value)}
              aria-label="Tahun"
            />
            <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={noDate}
                onChange={(e) => setNoDate(e.target.checked)}
              />
              Tanpa tanggal
            </label>
          </div>
          {isSuperAdmin && (
            <Select value={unitId} onValueChange={setUnitId}>
              <SelectTrigger aria-label="Unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua unit</SelectItem>
                {units.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.code} — {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={letterTypeId} onValueChange={setLetterTypeId}>
            <SelectTrigger aria-label="Jenis">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua jenis</SelectItem>
              {letterTypes.map((lt) => (
                <SelectItem key={lt.id} value={lt.id}>
                  {lt.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={direction} onValueChange={setDirection}>
            <SelectTrigger aria-label="Arah">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua arah</SelectItem>
              <SelectItem value="OUTGOING">Surat keluar</SelectItem>
              <SelectItem value="INCOMING">Surat masuk</SelectItem>
            </SelectContent>
          </Select>
          <Select value={hasFile} onValueChange={setHasFile}>
            <SelectTrigger aria-label="Berkas">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Berkas: semua</SelectItem>
              <SelectItem value="1">Berkas sudah ada</SelectItem>
              <SelectItem value="0">Berkas belum ada</SelectItem>
            </SelectContent>
          </Select>
          {isSuperAdmin && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={withdrawn}
                onChange={(e) => setWithdrawn(e.target.checked)}
              />
              Tampilkan yang ditarik
            </label>
          )}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {loading && !rows ? (
          <TableSkeleton rows={6} columns={6} />
        ) : rows && rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Tidak ada arsip lama.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Nomor</TableHead>
                  <TableHead>Perihal</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>Berkas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((r) => (
                  <TableRow key={r.id} className={r.withdrawn ? "opacity-60" : undefined}>
                    <TableCell className="whitespace-nowrap text-sm">
                      {r.tanggal ? formatDate(r.tanggal) : r.tanggalRaw}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <Link href={`/dashboard/arsip-lama/${r.id}`} className="hover:underline">
                        {r.nomor || "(tanpa nomor)"}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-md">
                      <Link
                        href={`/dashboard/arsip-lama/${r.id}`}
                        className="text-primary hover:underline"
                      >
                        {r.perihal}
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {r.direction === "INCOMING" && <Badge variant="outline">Masuk</Badge>}
                        {r.confidential && <Badge variant="destructive">Rahasia</Badge>}
                        {r.isPublic && <Badge variant="success">Publik</Badge>}
                        {r.withdrawn && <Badge variant="secondary">Ditarik</Badge>}
                        {r.source === "IMPORT_BP3M" && <Badge variant="outline">BP3M</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {r.unitCode ?? r.unitName ?? "-"}
                    </TableCell>
                    <TableCell className="text-sm">{r.jenis ?? "-"}</TableCell>
                    <TableCell>
                      {r.hasFile ? (
                        <Badge variant="success">Ada</Badge>
                      ) : (
                        <Badge variant="warning">Belum</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {total > 0 && (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Halaman {page} dari {totalPages} &middot; {total} hasil
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
