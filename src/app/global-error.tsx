"use client";

import { useEffect } from "react";

// Last-resort error screen for errors no other boundary catches. It replaces
// the root layout, so it brings its own <html>/<body> and inline styles.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
    }
  }, [error]);

  return (
    <html lang="id">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <main style={{ maxWidth: 480, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, marginBottom: 8 }}>Terjadi kesalahan</h1>
          <p style={{ color: "#555", lineHeight: 1.5 }}>
            Halaman tidak dapat ditampilkan. Kesalahan ini sudah tercatat. Silakan coba lagi; bila masih terjadi,
            hubungi Super Admin BAU{error.digest ? ` dan sebutkan kode ${error.digest}` : ""}.
          </p>
          <button
            onClick={reset}
            style={{ marginTop: 16, padding: "8px 20px", borderRadius: 6, border: "1px solid #999", background: "#fff", cursor: "pointer" }}
          >
            Coba lagi
          </button>
        </main>
      </body>
    </html>
  );
}
