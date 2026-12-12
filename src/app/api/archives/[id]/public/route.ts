import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { isPublicSearchType } from "@/lib/public-search";

const schema = z.object({ isPublic: z.boolean() });

/**
 * PATCH /api/archives/[id]/public  { isPublic }
 *
 * Shows or hides an SK/SE in the public SK search. Admin of the letter's
 * unit or SUPER_ADMIN only; every change is audited.
 */
export async function PATCH(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Data tidak valid" }, { status: 400 });

  const archive = await prisma.archive.findUnique({
    where: { id: params.id },
    select: { id: true, unitId: true, letterTypeCode: true, direction: true, deletedAt: true, isPublic: true },
  });
  if (!archive || archive.deletedAt) {
    return NextResponse.json({ error: "Arsip tidak ditemukan" }, { status: 404 });
  }
  const canManage =
    session.role === "SUPER_ADMIN" ||
    (session.role === "ADMIN_UNIT" && !!session.unitId && session.unitId === archive.unitId);
  if (!canManage) return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });

  if (archive.direction !== "OUTGOING" || !isPublicSearchType(archive.letterTypeCode)) {
    return NextResponse.json(
      { error: "Hanya SK dan Surat Edaran yang dapat ditampilkan di pencarian publik" },
      { status: 400 }
    );
  }

  const isPublic = parsed.data.isPublic;
  await prisma.$transaction(async (tx) => {
    await tx.archive.update({ where: { id: archive.id }, data: { isPublic } });
    await audit(
      {
        action: "UPDATE",
        actorId: session.userId,
        actorEmail: session.email,
        targetType: "Archive",
        targetId: archive.id,
        archiveId: archive.id,
        metadata: { field: "isPublic", from: archive.isPublic, to: isPublic },
      },
      tx
    );
  });
  return NextResponse.json({ ok: true, isPublic });
}
