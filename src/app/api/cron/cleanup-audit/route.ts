import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditCleanupWhere } from "@/lib/audit-retention";

export const dynamic = "force-dynamic";

/**
 * GET /api/cron/cleanup-audit
 *
 * Deletes audit log entries older than 2 years and webhook delivery records
 * older than 90 days. Designed to be called by Vercel Cron (weekly).
 *
 * Arsip Lama (LegacyDecree) audit history is kept forever and is excluded
 * from the audit log cleanup; see src/lib/audit-retention.ts.
 *
 * Security: Protected by CRON_SECRET env var (same as mark-overdue cron).
 */
export async function GET(req: Request) {
  // Validate cron secret to prevent unauthorized access. Fail CLOSED: if
  // CRON_SECRET isn't configured, refuse the request rather than silently
  // skipping auth (matches /api/cron/mark-overdue). This route permanently
  // deletes audit log rows, so an unset secret must never leave it open.
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const tokenOk = !!cronSecret && auth === `Bearer ${cronSecret}`;
  if (!tokenOk) {
    return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  }

  const now = new Date();

  // Audit logs: retain 2 years
  const auditCutoff = new Date(now);
  auditCutoff.setFullYear(auditCutoff.getFullYear() - 2);

  // Webhook deliveries: retain 90 days
  const webhookCutoff = new Date(now);
  webhookCutoff.setDate(webhookCutoff.getDate() - 90);

  // Email logs (counts only): retain 400 days
  const emailCutoff = new Date(now);
  emailCutoff.setDate(emailCutoff.getDate() - 400);

  const [auditResult, webhookResult, emailResult] = await Promise.all([
    prisma.auditLog.deleteMany({
      where: auditCleanupWhere(auditCutoff),
    }),
    prisma.webhookDelivery.deleteMany({
      where: { createdAt: { lt: webhookCutoff } },
    }),
    prisma.emailLog.deleteMany({ where: { createdAt: { lt: emailCutoff } } }),
  ]);

  console.log(
    `[cleanup-audit] Deleted ${auditResult.count} audit logs (before ${auditCutoff.toISOString()}) ` +
    `and ${webhookResult.count} webhook deliveries (before ${webhookCutoff.toISOString()})`
  );

  return NextResponse.json({
    ok: true,
    deletedAuditLogs: auditResult.count,
    deletedWebhookDeliveries: webhookResult.count,
    deletedEmailLogs: emailResult.count,
    cutoffs: {
      auditLog: auditCutoff.toISOString(),
      webhookDelivery: webhookCutoff.toISOString(),
    },
  });
}
