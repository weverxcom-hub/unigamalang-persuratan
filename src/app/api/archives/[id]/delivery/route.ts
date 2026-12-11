import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { ccReadableWhere, MAX_CC_UNITS } from "@/lib/cc";
import { runAfter } from "@/lib/after";
import {
  DELIVERY_METHODS,
  MAX_EXTERNAL_RECIPIENTS,
  MAX_RECIPIENT_NAME,
  summariseDelivery,
} from "@/lib/delivery";
import { notifyInternalRecipients } from "@/lib/delivery-notify";

/**
 * Pengiriman surat keluar.
 *
 * GET  — recipients and their status, plus what the caller may do.
 * POST — one action:
 *   add_external     issuer adds recipients outside UNIGA
 *   remove_external  issuer removes one that is not marked sent yet
 *   mark_sent        issuer records method, date and a note (resi, email, …)
 *   add_internal     issuer adds units (they also get read access, as Tembusan)
 *   confirm_received a recipient unit confirms it received the letter
 */

function clientIp(req: Request): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? null;
}

function appUrl(req: Request): string {
  return process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
}

const dateString = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Format tanggal tidak valid");

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_external"),
    names: z
      .array(z.string().trim().min(2, "Nama penerima minimal 2 karakter").max(MAX_RECIPIENT_NAME))
      .min(1, "Isi minimal satu penerima")
      .max(MAX_EXTERNAL_RECIPIENTS),
  }),
  z.object({ action: z.literal("remove_external"), deliveryId: z.string().min(1) }),
  z.object({
    action: z.literal("mark_sent"),
    deliveryId: z.string().min(1),
    method: z.enum(DELIVERY_METHODS),
    sentAt: dateString,
    note: z.string().trim().max(500).optional().nullable(),
  }),
  z.object({
    action: z.literal("add_internal"),
    unitIds: z.array(z.string().min(1)).min(1, "Pilih minimal satu unit").max(MAX_CC_UNITS),
  }),
  z.object({ action: z.literal("confirm_received") }),
]);

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

async function loadArchive(id: string) {
  return prisma.archive.findFirst({
    where: { id, deletedAt: null },
    include: {
      ccUnits: {
        include: { unit: { select: { id: true, code: true, name: true } } },
        orderBy: { unit: { code: "asc" } },
      },
      deliveries: { orderBy: { createdAt: "asc" } },
    },
  });
}

type LoadedArchive = NonNullable<Awaited<ReturnType<typeof loadArchive>>>;

/** Issuer side: same unit (admin or staff) or Super Admin. */
function canManage(session: Session, archive: LoadedArchive): boolean {
  return session.role === "SUPER_ADMIN" || (!!session.unitId && session.unitId === archive.unitId);
}

function canConfirm(session: Session, archive: LoadedArchive): boolean {
  return (
    archive.status === "ISSUED" &&
    !!session.unitId &&
    archive.ccUnits.some((c) => c.unitId === session.unitId && c.tracked && !c.receivedAt)
  );
}

function serialise(archive: LoadedArchive, session: Session) {
  return {
    archiveId: archive.id,
    number: archive.number,
    status: archive.status,
    summary: summariseDelivery({ ccUnits: archive.ccUnits.filter((c) => c.tracked), deliveries: archive.deliveries }),
    canManage: canManage(session, archive),
    canConfirm: canConfirm(session, archive),
    internal: archive.ccUnits.map((c) => ({
      unitId: c.unitId,
      code: c.unit.code,
      name: c.unit.name,
      receivedAt: c.receivedAt ? c.receivedAt.toISOString() : null,
      receivedByName: c.receivedByName,
      tracked: c.tracked,
    })),
    external: archive.deliveries.map((d) => ({
      id: d.id,
      name: d.name,
      method: d.method,
      sentAt: d.sentAt ? d.sentAt.toISOString() : null,
      note: d.note,
      sentByName: d.sentByName,
    })),
  };
}

export async function GET(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const archive = await loadArchive(params.id);
  if (!archive) return NextResponse.json({ error: "Arsip tidak ditemukan" }, { status: 404 });

  let canRead = canManage(session, archive);
  if (!canRead && session.unitId) {
    const cc = await prisma.archive.findFirst({
      where: { id: archive.id, ...ccReadableWhere(session.unitId) },
      select: { id: true },
    });
    canRead = !!cc;
  }
  if (!canRead) return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });

  return NextResponse.json({ delivery: serialise(archive, session) });
}

export async function POST(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });

  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error?.issues?.[0]?.message ?? "Data tidak valid" }, { status: 400 });
  }
  const input = parsed.data;

  const archive = await loadArchive(params.id);
  if (!archive) return NextResponse.json({ error: "Arsip tidak ditemukan" }, { status: 404 });
  if (archive.direction !== "OUTGOING") {
    return NextResponse.json({ error: "Pengiriman hanya untuk surat keluar" }, { status: 400 });
  }
  if (archive.status === "VOID") {
    return NextResponse.json({ error: "Nomor ini sudah dibatalkan" }, { status: 400 });
  }

  const auditBase = {
    action: "UPDATE" as const,
    actorId: session.userId,
    actorEmail: session.email,
    targetType: "Archive",
    targetId: archive.id,
    archiveId: archive.id,
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
  };

  if (input.action === "confirm_received") {
    if (!canConfirm(session, archive)) {
      return NextResponse.json(
        { error: "Konfirmasi hanya oleh unit penerima, setelah surat berstatus Terbit" },
        { status: 403 }
      );
    }
    await prisma.$transaction(async (tx) => {
      await tx.archiveCc.update({
        where: { archiveId_unitId: { archiveId: archive.id, unitId: session.unitId! } },
        data: { receivedAt: new Date(), receivedById: session.userId, receivedByName: session.name },
      });
      await audit({ ...auditBase, metadata: { delivery: "confirm_received", unitId: session.unitId } }, tx);
    });
  } else {
    if (!canManage(session, archive)) {
      return NextResponse.json({ error: "Hanya unit penerbit yang dapat mengatur pengiriman" }, { status: 403 });
    }

    if (input.action === "add_external") {
      const existing = new Set(archive.deliveries.map((d) => d.name.toLowerCase()));
      const names = [...new Set(input.names.map((n) => n.replace(/\s+/g, " ").trim()))].filter(
        (n) => !existing.has(n.toLowerCase())
      );
      if (archive.deliveries.length + names.length > MAX_EXTERNAL_RECIPIENTS) {
        return NextResponse.json({ error: `Penerima luar maksimal ${MAX_EXTERNAL_RECIPIENTS}` }, { status: 400 });
      }
      await prisma.$transaction(async (tx) => {
        if (names.length) {
          await tx.archiveDelivery.createMany({ data: names.map((name) => ({ archiveId: archive.id, name })) });
        }
        await audit({ ...auditBase, metadata: { delivery: "add_external", names } }, tx);
      });
    } else if (input.action === "remove_external") {
      const row = archive.deliveries.find((d) => d.id === input.deliveryId);
      if (!row) return NextResponse.json({ error: "Penerima tidak ditemukan" }, { status: 404 });
      if (row.sentAt) {
        return NextResponse.json({ error: "Penerima yang sudah dicatat terkirim tidak bisa dihapus" }, { status: 400 });
      }
      await prisma.$transaction(async (tx) => {
        await tx.archiveDelivery.delete({ where: { id: row.id } });
        await audit({ ...auditBase, metadata: { delivery: "remove_external", name: row.name } }, tx);
      });
    } else if (input.action === "mark_sent") {
      if (archive.status !== "ISSUED") {
        return NextResponse.json(
          { error: "Unggah dulu scan surat yang sudah ditandatangani (status Terbit), baru catat pengiriman" },
          { status: 400 }
        );
      }
      const row = archive.deliveries.find((d) => d.id === input.deliveryId);
      if (!row) return NextResponse.json({ error: "Penerima tidak ditemukan" }, { status: 404 });
      const sentAt = new Date(input.sentAt);
      if (sentAt.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
        return NextResponse.json({ error: "Tanggal kirim tidak boleh di masa depan" }, { status: 400 });
      }
      await prisma.$transaction(async (tx) => {
        await tx.archiveDelivery.update({
          where: { id: row.id },
          data: {
            method: input.method,
            sentAt,
            note: input.note?.trim() || null,
            sentById: session.userId,
            sentByName: session.name,
          },
        });
        await audit(
          {
            ...auditBase,
            metadata: { delivery: "mark_sent", name: row.name, method: input.method, sentAt: sentAt.toISOString() },
          },
          tx
        );
      });
    } else if (input.action === "add_internal") {
      const current = new Set(archive.ccUnits.map((c) => c.unitId));
      const unitIds = [...new Set(input.unitIds)].filter((id) => id !== archive.unitId && !current.has(id));
      if (current.size + unitIds.length > MAX_CC_UNITS) {
        return NextResponse.json({ error: `Penerima di UNIGA maksimal ${MAX_CC_UNITS} unit` }, { status: 400 });
      }
      if (unitIds.length) {
        const found = await prisma.unit.count({ where: { id: { in: unitIds }, deletedAt: null } });
        if (found !== unitIds.length) {
          return NextResponse.json({ error: "Salah satu unit tidak ditemukan atau telah dinonaktifkan" }, { status: 400 });
        }
      }
      await prisma.$transaction(async (tx) => {
        if (unitIds.length) {
          await tx.archiveCc.createMany({ data: unitIds.map((unitId) => ({ archiveId: archive.id, unitId })) });
        }
        await audit({ ...auditBase, metadata: { delivery: "add_internal", unitIds } }, tx);
      });
      if (unitIds.length && archive.status === "ISSUED") {
        const base = appUrl(req);
        runAfter("delivery.add_internal", () => notifyInternalRecipients(archive.id, base, unitIds));
      }
    }
  }

  const fresh = await loadArchive(archive.id);
  return NextResponse.json({ delivery: serialise(fresh!, session) });
}
