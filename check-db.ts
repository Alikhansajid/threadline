import { prisma } from './src/lib/prisma';

async function main() {
  const orgs = await prisma.organization.findMany();
  console.log("Organizations:", orgs.length);
  const memberships = await prisma.orgMembership.findMany();
  console.log("Memberships:", memberships.length);
  const users = await prisma.user.findMany();
  console.log("Users:", users.length);
  const factories = await prisma.externalFactory.findMany();
  console.log("External factories:", factories.length);
  const rules = await prisma.orderVisibilityRule.findMany();
  console.log("Visibility rules:", rules.length);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
