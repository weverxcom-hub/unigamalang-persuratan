import type { init } from "@sentry/nextjs";

type DataCollection = NonNullable<NonNullable<Parameters<typeof init>[0]>["dataCollection"]>;

// What Sentry may collect. Sentry 11 collects cookies, headers, query params,
// request bodies and DB query data by default; here that would mean session
// JWTs, login passwords and letter contents. Errors are sent with their stack
// trace only.
export const SENTRY_DATA_COLLECTION: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};
