import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Logging out revokes the session server-side, not just the cookie in this
 * browser (uji black box AUT-11, 11 Des 2026): bumping `sessionVersion`
 * makes every token signed before now invalid in `getSession()`, so a copied
 * or forgotten cookie stops working at once instead of living out its 7 days.
 * Side effect, by design: the user's other devices are logged out too.
 */
export async function POST() {
  const session = await getSession();
  if (session) {
    try {
      await prisma.user.update({
        where: { id: session.userId },
        data: { sessionVersion: { increment: 1 } },
      });
    } catch {
      // Still clear the cookie below; a failed revoke must not trap the
      // user in a logged-in browser.
    }
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
