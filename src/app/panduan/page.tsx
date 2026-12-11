import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { SiteFooter } from "@/components/app/footer";
import { PanduanContent } from "@/components/panduan/panduan-content";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Panduan Pengguna — Sistem Persuratan Universitas Gajayana",
  description: "Cara memakai Sistem Persuratan UNIGA, aturan nomor surat 2027, daftar kode, dan contoh nomor.",
};

// Re-read the policy at most every 10 minutes, so the public page stays
// cheap (no DB hit per visit) yet shows the rule once it is applied.
export const revalidate = 600;

export default async function PublicPanduanPage() {
  const policy = await prisma.numberingPolicy.findUnique({ where: { id: 1 } }).catch(() => null);
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3">
            <Logo size={48} showWordmark={false} />
            <div>
              <p className="text-sm text-muted-foreground">Sistem Manajemen Persuratan</p>
              <p className="font-semibold">Universitas Gajayana Malang</p>
            </div>
          </Link>
          <Link
            href="/login"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Masuk
          </Link>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Panduan Pengguna</h1>
        <p className="mt-2 mb-8 text-muted-foreground">
          Untuk Staf, Admin Unit, dan Super Admin. Simpan alamat ini: surat.unigamalang.ac.id/panduan
        </p>
        <PanduanContent
          role={null}
          policy={policy ? { template: policy.template, appliedAt: policy.appliedAt } : null}
          inApp={false}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
