import type { Instrumentation } from "next";
import { SENTRY_DATA_COLLECTION } from "@/lib/sentry-options";

// Server-side error reporting to Sentry. Off unless SENTRY_DSN is set, so
// local dev, tests and any deployment without the variable behave as before.
// Only the Node.js runtime reports; the edge middleware is too small to need it.
function enabled(): boolean {
  return Boolean(process.env.SENTRY_DSN) && process.env.NEXT_RUNTIME === "nodejs";
}

export async function register() {
  if (!enabled()) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    // Errors only (no tracing), with nothing from the request attached.
    dataCollection: SENTRY_DATA_COLLECTION,
    // Console output can carry letter data or emails; keep it out of reports.
    beforeBreadcrumb: (crumb) => (crumb.category === "console" ? null : crumb),
  });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!enabled()) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
