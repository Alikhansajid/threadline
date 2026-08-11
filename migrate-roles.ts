import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

async function main() {
  await prisma.$queryRawUnsafe(`UPDATE "OrgMembership" SET "role" = 'PRODUCTION_DEPARTMENT' WHERE "role" = 'PRODUCTION_MANAGER';`);
  console.log('Migrated Memberships');

  await prisma.$queryRawUnsafe(`UPDATE "TeamInvite" SET "role" = 'PRODUCTION_DEPARTMENT' WHERE "role" = 'PRODUCTION_MANAGER';`);
  console.log('Migrated TeamInvites');
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
