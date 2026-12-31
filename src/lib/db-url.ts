/**
 * Neon's free compute suspends after a few idle minutes and can take longer
 * than Prisma's default 5 s connect timeout to wake up, so the first request
 * after a quiet period failed with "Can't reach database server" (seen on
 * production 19-12-2026). Give the connection 15 s unless the URL already
 * says otherwise. Returns undefined when no URL is set so Prisma keeps its
 * own error.
 */
export const DEFAULT_CONNECT_TIMEOUT_S = 15;

export function withConnectTimeout(url: string | undefined, seconds = DEFAULT_CONNECT_TIMEOUT_S): string | undefined {
  if (!url) return undefined;
  if (/[?&]connect_timeout=/i.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}connect_timeout=${seconds}`;
}
