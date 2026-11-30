import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canModerateOldArchive } from "@/lib/arsip-lama/access";
import { ArsipLamaClient } from "./arsip-lama-client";
import { ImportButton } from "./import-button";

// Arsip Lama: letters made before the numbering system (incl. the BP3M SK
// recap), kept as long-term evidence. Separate from /dashboard/archives and
// never part of numbering or reports.
export default async function ArsipLamaPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const isSuper = session.role === "SUPER_ADMIN";
  if (!isSuper && !session.unitId) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Arsip Lama</h1>
        <p className="text-sm text-muted-foreground">
          Akun Anda belum punya unit, jadi belum ada arsip lama yang bisa ditampilkan.
        </p>
      </div>
    );
  }

  const [units, letterTypes] = await Promise.all([
    isSuper
      ? prisma.unit.findMany({
          where: { deletedAt: null },
          orderBy: { code: "asc" },
          select: { id: true, code: true, name: true },
        })
      : Promise.resolve([]),
    prisma.letterType.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Arsip Lama</h1>
        <p className="text-sm text-muted-foreground">
          Surat lama yang dibuat sebelum sistem penomoran ini dipakai, disimpan sebagai bukti
          jangka panjang. Tidak memengaruhi nomor surat baru dan tidak masuk laporan.
        </p>
      </div>

      {canModerateOldArchive(session) && <ImportButton />}

      <ArsipLamaClient
        units={units}
        letterTypes={letterTypes}
        isSuperAdmin={isSuper}
        canCreate={isSuper || session.role === "ADMIN_UNIT"}
      />
    </div>
  );
}
