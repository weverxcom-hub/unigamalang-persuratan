import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { NewOldArchiveForm } from "../form";

export default async function NewOldArchivePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const isSuper = session.role === "SUPER_ADMIN";
  if (!isSuper && !(session.role === "ADMIN_UNIT" && session.unitId)) {
    redirect("/dashboard/arsip-lama");
  }

  const [units, letterTypes] = await Promise.all([
    prisma.unit.findMany({
      where: { deletedAt: null, ...(isSuper ? {} : { id: session.unitId! }) },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.letterType.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/arsip-lama" className="text-sm text-muted-foreground hover:underline">
          ← Arsip Lama
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Tambah surat lama</h1>
        <p className="text-sm text-muted-foreground">
          Catat surat lama beserta pindaiannya. Nomor yang diisi di sini tidak memakai nomor urut
          surat baru.
        </p>
      </div>
      <Card>
        <CardContent className="pt-6">
          <NewOldArchiveForm
            units={units}
            letterTypes={letterTypes}
            lockedUnitId={isSuper ? null : session.unitId}
          />
        </CardContent>
      </Card>
    </div>
  );
}
