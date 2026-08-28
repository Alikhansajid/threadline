const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const orgs = await prisma.organization.findMany();
  console.log("Organizations:", orgs.length);
  const memberships = await prisma.orgMembership.findMany();
  console.log("Memberships:", memberships.length);
  const users = await prisma.user.findMany();
  console.log("Users:", users.length);
  console.log(JSON.stringify({ orgs, memberships, users }, null, 2));
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
