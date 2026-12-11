import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { unitCodeSchema } from "@/lib/unit-code";
import { newUnitDefaultTemplate } from "@/lib/numbering-2027/catalog";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const units = await prisma.unit.findMany({
    where: { deletedAt: null },
    orderBy: { code: "asc" },
  });
  // Units rarely change. Browser cache for 30s + serve-while-revalidate to
  // reduce repeat DB hits during navigation between dashboard pages. `private`
  // keeps it out of any shared CDN cache.
  return NextResponse.json(
    {
      units: units.map((u) => ({
        id: u.id,
        code: u.code,
        name: u.name,
        formatTemplate: u.formatTemplate,
        createdAt: u.createdAt.toISOString(),
      })),
    },
    {
      headers: {
        "Cache-Control": "private, max-age=30, stale-while-revalidate=120",
      },
    }
  );
}

const schema = z.object({
  code: unitCodeSchema,
  name: z.string().min(3, "Nama unit minimal 3 karakter"),
  formatTemplate: z.string().min(3).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  if (session.role !== "SUPER_ADMIN") {
    return NextResponse.json(
      { error: "Hanya Super Admin Pusat yang dapat menambah unit" },
      { status: 403 }
    );
  }
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error?.issues?.[0]?.message ?? "Data tidak valid" },
      { status: 400 }
    );
  }
  const existing = await prisma.unit.findUnique({ where: { code: parsed.data.code } });
  if (existing) {
    if (existing.deletedAt) {
      return NextResponse.json(
        { error: "Kode pernah dipakai (unit dinonaktifkan). Aktifkan kembali alih-alih membuat baru." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Kode unit sudah digunakan" }, { status: 409 });
  }
  const policy = await prisma.numberingPolicy.findUnique({ where: { id: 1 } });
  const unit = await prisma.unit.create({
    data: {
      code: parsed.data.code,
      name: parsed.data.name,
      formatTemplate: parsed.data.formatTemplate || newUnitDefaultTemplate(policy?.template),
    },
  });
  // Audit L3 (2026-08-27): PATCH and DELETE on this resource already write
  // an audit row; POST (creation) was the one gap in an otherwise-consistent
  // master-data audit trail.
  await audit({
    action: "CREATE",
    actorId: session.userId,
    actorEmail: session.email,
    targetType: "Unit",
    targetId: unit.id,
    metadata: { code: unit.code, name: unit.name, formatTemplate: unit.formatTemplate },
  });
  return NextResponse.json(
    {
      unit: {
        id: unit.id,
        code: unit.code,
        name: unit.name,
        formatTemplate: unit.formatTemplate,
        createdAt: unit.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
