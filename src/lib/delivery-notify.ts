import { prisma } from "./prisma";
import { renderLetterNoticeEmail, sendEmail } from "./email";
import { formatDate } from "./utils";
import { daysAgo, REMIND_ISSUER_AFTER_DAYS, REMIND_RECIPIENT_AFTER_DAYS } from "./delivery";

/** Admins of `unitIds`, active accounts only. */
async function unitAdmins(unitIds: string[]) {
  if (unitIds.length === 0) return [];
  return prisma.user.findMany({
    where: { unitId: { in: unitIds }, role: "ADMIN_UNIT", deletedAt: null },
    select: { name: true, email: true, unitId: true },
  });
}

/**
 * Tell the admins of the recipient units (all, or `onlyUnitIds`) that a
 * letter for them is in the app and asks for "Sudah diterima". Called when a
 * letter becomes ISSUED and when units are added to an ISSUED letter.
 */
export async function notifyInternalRecipients(
  archiveId: string,
  appUrl: string,
  onlyUnitIds?: string[]
): Promise<void> {
  const archive = await prisma.archive.findUnique({
    where: { id: archiveId },
    include: { unit: { select: { name: true } }, ccUnits: { select: { unitId: true, receivedAt: true, tracked: true } } },
  });
  if (!archive || archive.status !== "ISSUED" || archive.direction !== "OUTGOING") return;
  const targets = archive.ccUnits
    .filter((c) => c.tracked && !c.receivedAt && (!onlyUnitIds || onlyUnitIds.includes(c.unitId)))
    .map((c) => c.unitId);
  for (const admin of await unitAdmins(targets)) {
    const msg = renderLetterNoticeEmail({
      title: "Surat untuk Unit Anda",
      recipientName: admin.name,
      intro: `${archive.unit.name} mengirim surat kepada unit Anda. Buka arsipnya, lalu tekan "Sudah diterima".`,
      lines: [
        ["Nomor", archive.number],
        ["Perihal", archive.subject],
        ["Tanggal", formatDate(archive.date)],
      ],
      action: "Buka dan konfirmasi",
      appUrl,
      archiveId: archive.id,
    });
    await sendEmail({
      to: admin.email,
      subject: `Surat untuk unit Anda · ${archive.number}`,
      html: msg.html,
      text: msg.text,
      tags: [{ name: "event", value: "delivery-internal" }],
    });
  }
}

/**
 * Daily reminders (run from the overdue cron), each sent once:
 *   - issuer: ISSUED letter with an outside recipient not marked sent after
 *     REMIND_ISSUER_AFTER_DAYS;
 *   - recipient unit: not confirmed after REMIND_RECIPIENT_AFTER_DAYS.
 * "Since" is the later of the letter date and the last change to the row
 * (the proof upload that made it ISSUED updates it).
 */
export async function runDeliveryReminders(now: Date, appUrl: string) {
  const issuerCutoff = daysAgo(now, REMIND_ISSUER_AFTER_DAYS);
  const recipientCutoff = daysAgo(now, REMIND_RECIPIENT_AFTER_DAYS);

  const unsent = await prisma.archive.findMany({
    where: {
      deletedAt: null,
      status: "ISSUED",
      direction: "OUTGOING",
      deliveryRemindedAt: null,
      date: { lt: issuerCutoff },
      updatedAt: { lt: issuerCutoff },
      deliveries: { some: { sentAt: null } },
    },
    include: { deliveries: { where: { sentAt: null }, select: { name: true } } },
    take: 200,
  });
  let issuerEmails = 0;
  for (const a of unsent) {
    // The person who took the number, plus the unit's admins.
    const people = await prisma.user.findMany({
      where: {
        deletedAt: null,
        OR: [{ id: a.createdById }, { unitId: a.unitId, role: "ADMIN_UNIT" }],
      },
      select: { name: true, email: true },
    });
    for (const p of people) {
      const msg = renderLetterNoticeEmail({
        title: "Surat Belum Dikirim",
        recipientName: p.name,
        intro: "surat ini sudah terbit tetapi pengirimannya ke penerima berikut belum dicatat.",
        lines: [
          ["Nomor", a.number],
          ["Perihal", a.subject],
          ["Belum dikirim ke", a.deliveries.map((d) => d.name).join(", ")],
        ],
        action: "Catat pengiriman",
        appUrl,
        archiveId: a.id,
      });
      await sendEmail({
        to: p.email,
        subject: `Belum dikirim · ${a.number}`,
        html: msg.html,
        text: msg.text,
        tags: [{ name: "event", value: "delivery-remind-issuer" }],
      });
      issuerEmails++;
    }
  }
  if (unsent.length) {
    await prisma.archive.updateMany({
      where: { id: { in: unsent.map((a) => a.id) } },
      data: { deliveryRemindedAt: now },
    });
  }

  const unconfirmed = await prisma.archiveCc.findMany({
    where: {
      receivedAt: null,
      remindedAt: null,
      tracked: true,
      createdAt: { lt: recipientCutoff },
      archive: {
        deletedAt: null,
        status: "ISSUED",
        direction: "OUTGOING",
        date: { lt: recipientCutoff },
        updatedAt: { lt: recipientCutoff },
      },
    },
    include: { archive: { select: { id: true, number: true, subject: true, unit: { select: { name: true } } } } },
    take: 500,
  });
  let recipientEmails = 0;
  const admins = await unitAdmins([...new Set(unconfirmed.map((c) => c.unitId))]);
  for (const c of unconfirmed) {
    for (const admin of admins.filter((x) => x.unitId === c.unitId)) {
      const msg = renderLetterNoticeEmail({
        title: "Mohon Konfirmasi Penerimaan Surat",
        recipientName: admin.name,
        intro: `surat dari ${c.archive.unit.name} untuk unit Anda belum dikonfirmasi diterima.`,
        lines: [
          ["Nomor", c.archive.number],
          ["Perihal", c.archive.subject],
        ],
        action: "Buka dan konfirmasi",
        appUrl,
        archiveId: c.archive.id,
      });
      await sendEmail({
        to: admin.email,
        subject: `Mohon konfirmasi · ${c.archive.number}`,
        html: msg.html,
        text: msg.text,
        tags: [{ name: "event", value: "delivery-remind-recipient" }],
      });
      recipientEmails++;
    }
  }
  for (const c of unconfirmed) {
    await prisma.archiveCc.update({
      where: { archiveId_unitId: { archiveId: c.archiveId, unitId: c.unitId } },
      data: { remindedAt: now },
    });
  }

  return {
    issuerReminded: unsent.length,
    issuerEmails,
    recipientReminded: unconfirmed.length,
    recipientEmails,
  };
}
