import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { PanduanContent } from "@/components/panduan/panduan-content";

export const metadata = {
  title: "Panduan Pengguna — Sistem Persuratan Universitas Gajayana",
};

const ROLE_LABEL = { SUPER_ADMIN: "Super Admin", ADMIN_UNIT: "Admin Unit", USER: "Staf" } as const;

export default async function PanduanPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  // Set once the 2027 numbering rule is applied (/dashboard/numbering-rule).
  const policy = await prisma.numberingPolicy.findUnique({ where: { id: 1 } });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-start gap-3">
        <BookOpen className="mt-1 h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Panduan Pengguna</h1>
          {/* div, not p: Badge renders a div, and a div inside a p breaks hydration. */}
          <div className="text-sm text-muted-foreground">
            Cara memakai Sistem Persuratan UNIGA, aturan nomor surat 2027, daftar kode, dan contoh nomor untuk
            semua peran. Peran Anda:{" "}
            <Badge variant="outline" className="ml-1 align-middle">
              {ROLE_LABEL[session.role]}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Panduan ini juga bisa dibuka tanpa masuk di <a className="text-primary hover:underline" href="/panduan">surat.unigamalang.ac.id/panduan</a>.
          </p>
        </div>
      </div>
      <PanduanContent
        role={session.role}
        policy={policy ? { template: policy.template, appliedAt: policy.appliedAt } : null}
        inApp
      />
    </div>
  );
}
