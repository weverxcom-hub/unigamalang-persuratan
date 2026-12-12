/**
 * Data for the SUPER_ADMIN "Pemantauan Sistem" page: how close the app is to
 * the limits of the free plans it runs on (decided by BAU on 6 Dec 2026:
 * Vercel Hobby, Neon Free, Resend Free), plus recent activity.
 *
 * Everything here is read-only. Neon's compute hours are only available
 * through the Neon API, so that block is optional (NEON_API_KEY and
 * NEON_PROJECT_ID). Email counts come from EmailLog, written by sendEmail().
 */
import { prisma } from "@/lib/prisma";
import { EMAIL_AVAILABLE } from "@/lib/email";
import { gdriveAvailable } from "@/lib/gdrive";
import { getJakartaParts, jakartaMonthStart } from "@/lib/timezone";

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

const envNumber = (name: string, fallback: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

/** Free-plan limits; override with env vars when the plan changes. */
export function planLimits() {
  return {
    emailPerDay: envNumber("EMAIL_DAILY_LIMIT", 100),
    emailPerMonth: envNumber("EMAIL_MONTHLY_LIMIT", 3000),
    dbStorageMb: envNumber("NEON_STORAGE_LIMIT_MB", 512),
    computeHours: envNumber("NEON_COMPUTE_LIMIT_HOURS", 100),
  };
}

export type UsageLevel = "aman" | "waspada" | "bahaya" | "habis";

/** Traffic-light level for `used` out of `limit`. */
export function usageLevel(used: number, limit: number): UsageLevel {
  if (!(limit > 0)) return "aman";
  const pct = (used / limit) * 100;
  if (pct >= 100) return "habis";
  if (pct >= 90) return "bahaya";
  if (pct >= 70) return "waspada";
  return "aman";
}

/** Start of the Jakarta calendar day containing `date`, as a UTC instant. */
export function jakartaDayStart(date: Date = new Date()): Date {
  const { year, month, day } = getJakartaParts(date);
  return new Date(Date.UTC(year, month - 1, day) - JAKARTA_OFFSET_MS);
}

/** Linear projection of month-to-date usage to the end of the month. */
export function projectMonthEnd(used: number, now: Date, monthStart: Date, nextMonthStart: Date): number {
  const elapsed = now.getTime() - monthStart.getTime();
  const total = nextMonthStart.getTime() - monthStart.getTime();
  if (elapsed <= 0) return used;
  return Math.round((used * total) / elapsed);
}

export interface NeonUsage {
  computeHours: number;
  activeHours: number;
  storageBytes: number | null;
  periodStart: string | null;
}

async function neonUsage(): Promise<{ usage: NeonUsage | null; status: "off" | "ok" | "error" }> {
  const key = process.env.NEON_API_KEY;
  const project = process.env.NEON_PROJECT_ID;
  if (!key || !project) return { usage: null, status: "off" };
  try {
    const res = await fetch(`https://console.neon.tech/api/v2/projects/${encodeURIComponent(project)}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { usage: null, status: "error" };
    const p = ((await res.json()) as { project?: Record<string, unknown> }).project ?? {};
    const num = (k: string) => (typeof p[k] === "number" ? (p[k] as number) : 0);
    return {
      status: "ok",
      usage: {
        computeHours: num("compute_time_seconds") / 3600,
        activeHours: num("active_time_seconds") / 3600,
        storageBytes: typeof p.synthetic_storage_size === "number" ? (p.synthetic_storage_size as number) : null,
        periodStart: typeof p.consumption_period_start === "string" ? (p.consumption_period_start as string) : null,
      },
    };
  } catch {
    return { usage: null, status: "error" };
  }
}

export interface DailyPoint {
  day: string; // YYYY-MM-DD (Jakarta)
  letters: number;
  emails: number;
}

export async function getSystemStatus() {
  const now = new Date();
  const limits = planLimits();
  const { year, month } = getJakartaParts(now);
  const monthStart = jakartaMonthStart(year, month);
  const nextMonthStart = jakartaMonthStart(year, month + 1);
  const todayStart = jakartaDayStart(now);
  const weekStart = new Date(todayStart.getTime() - 6 * 86400000);
  const seriesStart = new Date(todayStart.getTime() - 13 * 86400000);

  // Database round trip and size.
  const t0 = performance.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatencyMs = Math.round(performance.now() - t0);
  const [sizeRow] = await prisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database()) AS bytes`;
  const [connRow] = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database()`;

  const [
    lettersToday,
    lettersWeek,
    lettersMonth,
    byStatus,
    byUnitMonth,
    uploadsToday,
    uploadsMonth,
    usersActive,
    loginsWeek,
    failedLogins24h,
    openTickets,
    emailToday,
    emailMonth,
    emailFailedMonth,
    emailQuotaErrorsMonth,
    lastEmailError,
    emailByKind,
    letterSeries,
    emailSeries,
    neon,
  ] = await Promise.all([
    prisma.archive.count({ where: { deletedAt: null, createdAt: { gte: todayStart } } }),
    prisma.archive.count({ where: { deletedAt: null, createdAt: { gte: weekStart } } }),
    prisma.archive.count({ where: { deletedAt: null, createdAt: { gte: monthStart } } }),
    prisma.archive.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } }),
    prisma.archive.groupBy({
      by: ["unitId"],
      where: { deletedAt: null, createdAt: { gte: monthStart } },
      _count: { _all: true },
      orderBy: { _count: { unitId: "desc" } },
      take: 8,
    }),
    prisma.auditLog.count({ where: { action: "UPLOAD", createdAt: { gte: todayStart } } }),
    prisma.auditLog.count({ where: { action: "UPLOAD", createdAt: { gte: monthStart } } }),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.auditLog.findMany({
      where: { action: "LOGIN", createdAt: { gte: weekStart }, actorId: { not: null } },
      distinct: ["actorId"],
      select: { actorId: true },
    }),
    prisma.auditLog.count({ where: { action: "LOGIN_FAILED", createdAt: { gte: new Date(now.getTime() - 86400000) } } }),
    prisma.ticket.count({ where: { status: { in: ["NEW", "IN_PROGRESS"] } } }),
    prisma.emailLog.count({ where: { skipped: false, createdAt: { gte: todayStart } } }),
    prisma.emailLog.count({ where: { skipped: false, createdAt: { gte: monthStart } } }),
    prisma.emailLog.count({ where: { skipped: false, ok: false, createdAt: { gte: monthStart } } }),
    prisma.emailLog.count({
      where: { createdAt: { gte: monthStart }, error: { in: ["daily_quota_exceeded", "monthly_quota_exceeded", "rate_limit_exceeded"] } },
    }),
    prisma.emailLog.findFirst({
      where: { ok: false, skipped: false },
      orderBy: { createdAt: "desc" },
      select: { error: true, createdAt: true, kind: true },
    }),
    prisma.emailLog.groupBy({
      by: ["kind"],
      where: { skipped: false, createdAt: { gte: monthStart } },
      _count: { _all: true },
    }),
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS d, count(*)::int AS n
      FROM "Archive" WHERE "deletedAt" IS NULL AND "createdAt" >= ${seriesStart} GROUP BY 1`,
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS d, count(*)::int AS n
      FROM "EmailLog" WHERE skipped = false AND "createdAt" >= ${seriesStart} GROUP BY 1`,
    neonUsage(),
  ]);

  const unitIds = byUnitMonth.map((r) => r.unitId);
  const unitRows = unitIds.length
    ? await prisma.unit.findMany({ where: { id: { in: unitIds } }, select: { id: true, code: true, name: true } })
    : [];
  const unitById = new Map(unitRows.map((u) => [u.id, u]));

  const letterMap = new Map(letterSeries.map((r) => [r.d, r.n]));
  const emailMap = new Map(emailSeries.map((r) => [r.d, r.n]));
  const daily: DailyPoint[] = [];
  for (let i = 0; i < 14; i++) {
    const p = getJakartaParts(new Date(seriesStart.getTime() + i * 86400000 + JAKARTA_OFFSET_MS / 2));
    const day = `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
    daily.push({ day, letters: letterMap.get(day) ?? 0, emails: emailMap.get(day) ?? 0 });
  }

  const dbBytes = Number(sizeRow?.bytes ?? 0);
  const status = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])) as Record<string, number>;

  const warnings: { level: UsageLevel; text: string }[] = [];
  const check = (used: number, limit: number, label: string) => {
    const level = usageLevel(used, limit);
    if (level !== "aman") {
      warnings.push({ level, text: `${label}: ${used.toLocaleString("id-ID")} dari ${limit.toLocaleString("id-ID")} (${Math.round((used / limit) * 100)}%)` });
    }
  };
  if (EMAIL_AVAILABLE) {
    check(emailToday, limits.emailPerDay, "Email hari ini");
    check(emailMonth, limits.emailPerMonth, "Email bulan ini");
    const projected = projectMonthEnd(emailMonth, now, monthStart, nextMonthStart);
    if (usageLevel(emailMonth, limits.emailPerMonth) === "aman" && projected >= limits.emailPerMonth) {
      warnings.push({ level: "waspada", text: `Email bulan ini diperkirakan mencapai ${projected.toLocaleString("id-ID")} di akhir bulan (batas ${limits.emailPerMonth.toLocaleString("id-ID")}).` });
    }
  } else {
    warnings.push({ level: "waspada", text: "Email belum dikonfigurasi: notifikasi tidak terkirim." });
  }
  if (emailQuotaErrorsMonth > 0) {
    warnings.push({ level: "habis", text: `${emailQuotaErrorsMonth} email bulan ini ditolak karena batas kiriman penyedia email.` });
  }
  check(Math.round(dbBytes / 1048576), limits.dbStorageMb, "Ukuran database (MB)");
  if (neon.usage) {
    check(Math.round(neon.usage.computeHours * 10) / 10, limits.computeHours, "Jam komputasi database bulan ini");
  }
  if (!gdriveAvailable()) warnings.push({ level: "bahaya", text: "Google Drive belum dikonfigurasi: bukti tidak tersimpan di Drive." });
  if ((status.OVERDUE ?? 0) > 0) {
    warnings.push({ level: "waspada", text: `${status.OVERDUE} surat terlambat mengunggah bukti (lebih dari 14 hari).` });
  }
  if (failedLogins24h >= 20) {
    warnings.push({ level: "waspada", text: `${failedLogins24h} percobaan masuk gagal dalam 24 jam terakhir.` });
  }

  return {
    generatedAt: now.toISOString(),
    limits,
    db: { latencyMs: dbLatencyMs, bytes: dbBytes, connections: connRow?.n ?? 0 },
    neon,
    email: {
      configured: EMAIL_AVAILABLE,
      today: emailToday,
      month: emailMonth,
      failedMonth: emailFailedMonth,
      quotaErrorsMonth: emailQuotaErrorsMonth,
      projectedMonth: projectMonthEnd(emailMonth, now, monthStart, nextMonthStart),
      lastError: lastEmailError,
      byKind: emailByKind.map((r) => ({ kind: r.kind, count: r._count._all })).sort((a, b) => b.count - a.count),
    },
    drive: { configured: gdriveAvailable(), uploadsToday, uploadsMonth },
    letters: {
      today: lettersToday,
      week: lettersWeek,
      month: lettersMonth,
      status,
      byUnitMonth: byUnitMonth.map((r) => ({
        code: unitById.get(r.unitId)?.code ?? "?",
        name: unitById.get(r.unitId)?.name ?? "",
        count: r._count._all,
      })),
    },
    users: { active: usersActive, loggedInWeek: loginsWeek.length, failedLogins24h },
    openTickets,
    daily,
    warnings,
  };
}

export type SystemStatus = Awaited<ReturnType<typeof getSystemStatus>>;
