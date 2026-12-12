import { prisma } from "@/lib/prisma";
import type { RateLimitResult } from "@/lib/rate-limit";

/**
 * Per-account password lockout backed by the database (audit 12-12-2026).
 *
 * The in-memory limiter in rate-limit.ts is per Vercel instance, so an
 * attacker whose requests land on several warm instances gets several
 * buckets. Failed logins are already written to AuditLog (LOGIN_FAILED with
 * actorEmail), so counting them gives one shared counter across instances.
 */
export const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
export const LOCKOUT_MAX_FAILURES = 10;

/** Pure decision, exported for tests. */
export function lockoutDecision(
  recentFailures: number,
  oldestFailureAt: Date | null,
  now: number = Date.now()
): RateLimitResult {
  if (recentFailures < LOCKOUT_MAX_FAILURES) {
    return { allowed: true, remaining: LOCKOUT_MAX_FAILURES - recentFailures, resetAt: now };
  }
  const resetAt = (oldestFailureAt?.getTime() ?? now) + LOCKOUT_WINDOW_MS;
  return { allowed: false, remaining: 0, resetAt: Math.max(resetAt, now + 1000) };
}

export async function checkAccountLockout(email: string, now: number = Date.now()): Promise<RateLimitResult> {
  const since = new Date(now - LOCKOUT_WINDOW_MS);
  const where = {
    action: "LOGIN_FAILED" as const,
    actorEmail: email.toLowerCase(),
    createdAt: { gte: since },
  };
  const [count, oldest] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findFirst({ where, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
  ]);
  return lockoutDecision(count, oldest?.createdAt ?? null, now);
}
