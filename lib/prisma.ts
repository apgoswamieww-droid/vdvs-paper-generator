import { PrismaClient } from "@prisma/client";

// ============================================================
//  Prisma Client Singleton
//
//  In Next.js, hot-reloading in development can create multiple
//  Prisma Client instances, exhausting database connections.
//  This pattern caches the client on the global object in dev.
// ============================================================

declare global {
  // Allow the global `var` declaration for the cached instance
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

function resolveDatabaseUrl(): string | undefined {
  let url = process.env.DATABASE_URL;
  if (!url) return undefined;
  if (!url.includes("connect_timeout=")) {
    const separator = url.includes("?") ? "&" : "?";
    url = `${url}${separator}connect_timeout=30&pool_timeout=30`;
  }
  return url;
}

const prismaClientSingleton = () => {
  const url = resolveDatabaseUrl();
  return new PrismaClient({
    ...(url ? { datasources: { db: { url } } } : {}),
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
};

// In development, discard any stale cached client that predates schema updates
if (globalThis.prisma && !(globalThis.prisma as unknown as { studentProfile?: unknown }).studentProfile) {
  try {
    void globalThis.prisma.$disconnect();
  } catch {}
  globalThis.prisma = undefined;
}

const prisma = globalThis.prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}

export default prisma;
