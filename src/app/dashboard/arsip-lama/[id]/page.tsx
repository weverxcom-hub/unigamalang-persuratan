import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  canEditOldArchive,
  canModerateOldArchive,
  canViewOldArchive,
} from "@/lib/arsip-lama/access";
import { DetailClient } from "./detail-client";

export default async function OldArchiveDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ unggah?: string }>;
}) {
  const { id } = await params;
  const { unggah } = await searchParams;
  const session = await getSession();
  if (!session) redirect("/login");

  const row = await prisma.legacyDecree.findUnique({
    where: { id },
    select: { id: true, unitId: true, confidential: true, withdrawnAt: true },
  });
  // Not found and not allowed look the same, so the URL reveals nothing.
  if (!row || !canViewOldArchive(session, row)) notFound();

  const isSuper = canModerateOldArchive(session);
  const [units, letterTypes] = await Promise.all([
    prisma.unit.findMany({
      where: { deletedAt: null, ...(isSuper ? {} : { id: session.unitId ?? "" }) },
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
      <Link href="/dashboard/arsip-lama" className="text-sm text-muted-foreground hover:underline">
        ← Arsip Lama
      </Link>
      <DetailClient
        id={id}
        units={units}
        letterTypes={letterTypes}
        canEdit={canEditOldArchive(session, row)}
        isSuperAdmin={isSuper}
        uploadFailed={unggah === "gagal"}
      />
    </div>
  );
}
