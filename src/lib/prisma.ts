// import { PrismaClient } from "@prisma/client";
// import { PrismaPg } from "@prisma/adapter-pg";
// import pg from "pg";

// const globalForPrisma = globalThis as unknown as {
//   prisma: PrismaClient | undefined;
// };

// let prismaInstance: PrismaClient;

// const connectionString = process.env.DATABASE_URL;

// if (globalForPrisma.prisma) {
//   prismaInstance = globalForPrisma.prisma;
// } else {
//   const activeConnectionString = (!connectionString || connectionString.includes("[PASSWORD]"))
//     ? "postgresql://postgres:postgres@localhost:5432/postgres"
//     : connectionString;

//   try {
//     const pool = new pg.Pool({ connectionString: activeConnectionString });
//     const adapter = new PrismaPg(pool);
//     prismaInstance = new PrismaClient({ adapter });
//   } catch (e) {
//     console.warn("Prisma failed to initialize with pg adapter, falling back to dummy client:", e);
//     // As a last resort during build time
//     const dummyPool = new pg.Pool({ connectionString: "postgresql://postgres:postgres@localhost:5432/postgres" });
//     prismaInstance = new PrismaClient({ adapter: new PrismaPg(dummyPool) });
//   }

//   if (process.env.NODE_ENV !== "production") {
//     globalForPrisma.prisma = prismaInstance;
//   }
// }

// export const prisma = prismaInstance;
// export default prisma;



import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma && "yarnInventoryItem" in (globalForPrisma.prisma as any)
    ? globalForPrisma.prisma
    : new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;