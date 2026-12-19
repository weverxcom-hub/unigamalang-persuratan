import { PrismaClient } from "@prisma/client";
import { withConnectTimeout } from "./db-url";

// Reuse a single PrismaClient across hot reloads in dev.
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    // Outside dev, error messages carry no query arguments (they may hold
    // personal data and end up in logs and error reports). Codes stay.
    errorFormat: process.env.NODE_ENV === "development" ? "pretty" : "minimal",
    datasourceUrl: withConnectTimeout(process.env.DATABASE_URL),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
