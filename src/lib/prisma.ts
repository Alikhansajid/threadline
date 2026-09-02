import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  pool?: Pool;
  prisma?: PrismaClient;
};

// Reset prisma instance when this module is reloaded by HMR
globalForPrisma.prisma = undefined;
// Trigger fresh client reload after schema update (2026-09-02-T1737)

const pool =
  globalForPrisma.pool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.pool = pool;
}

const adapter = new PrismaPg(pool);

function createClient() {
  if (typeof require !== "undefined" && require.cache) {
    Object.keys(require.cache).forEach((key) => {
      if (key.includes("@prisma") || key.includes(".prisma")) {
        delete require.cache[key];
      }
    });
    try {
      const { PrismaClient: FreshClient } = require("@prisma/client");
      return new FreshClient({ adapter });
    } catch {
      // fallback to static import
    }
  }
  return new PrismaClient({ adapter });
}

// Proxy wrapper automatically refreshes PrismaClient if new models are missing in dev HMR
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (!globalForPrisma.prisma || (typeof prop === "string" && (globalForPrisma.prisma as any)[prop] === undefined)) {
      globalForPrisma.prisma = createClient();
    }
    return (globalForPrisma.prisma as any)[prop];
  },
});