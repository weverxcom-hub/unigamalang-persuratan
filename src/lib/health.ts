// Health check used by the uptime monitor (GET /api/health).
//
// The plain check never touches the database on purpose: the monitor pings
// every 5 minutes, and a database query each time would keep the Neon compute
// awake around the clock (~182 CU-hours a month), past the Free plan's 100.
// `?db=1` adds a `SELECT 1` for a manual or occasional check; the daily backup
// workflow already proves the database is reachable once a day.

export const DB_TIMEOUT_MS = 5_000;

export interface HealthResult {
  httpStatus: 200 | 503;
  body: {
    status: "ok" | "error";
    time: string;
    db?: "ok" | "gagal";
    dbMs?: number;
  };
}

export async function checkHealth(opts: {
  checkDb: boolean;
  ping: () => Promise<unknown>;
  now?: () => number;
  timeoutMs?: number;
}): Promise<HealthResult> {
  const now = opts.now ?? Date.now;
  const time = new Date(now()).toISOString();
  if (!opts.checkDb) return { httpStatus: 200, body: { status: "ok", time } };

  const started = now();
  const timeoutMs = opts.timeoutMs ?? DB_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      opts.ping(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      }),
    ]);
    return { httpStatus: 200, body: { status: "ok", time, db: "ok", dbMs: Math.round(now() - started) } };
  } catch {
    // No error text in the body: this endpoint is public.
    return { httpStatus: 503, body: { status: "error", time, db: "gagal" } };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
