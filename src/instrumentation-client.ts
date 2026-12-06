// Browser-side error reporting to Sentry. Off unless NEXT_PUBLIC_SENTRY_DSN
// was set at build time. The SDK is loaded lazily so pages carry no extra
// bundle when reporting is off.
import { SENTRY_DATA_COLLECTION } from "@/lib/sentry-options";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  void import("@sentry/nextjs").then((Sentry) =>
    Sentry.init({
      dsn,
      environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
      // Errors only (no tracing), with nothing from the request attached.
      dataCollection: SENTRY_DATA_COLLECTION,
      // Console output can carry letter data or emails; keep it out of reports.
      beforeBreadcrumb: (crumb) => (crumb.category === "console" ? null : crumb),
    }),
  );
}
