import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkHealth } from "@/lib/health";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

// Public, unauthenticated: answers the uptime monitor. See src/lib/health.ts
// for why the database is only queried with ?db=1.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const checkDb = new URL(req.url).searchParams.get("db") === "1";

  if (checkDb && !rateLimit(`health-db:${getClientIp(req)}`, 10, 60_000).allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi sebentar." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await checkHealth({ checkDb, ping: () => prisma.$queryRaw`SELECT 1` });
  if (result.httpStatus === 503) console.error("[health] database tidak menjawab");
  return NextResponse.json(result.body, {
    status: result.httpStatus,
    headers: { "Cache-Control": "no-store" },
  });
}
