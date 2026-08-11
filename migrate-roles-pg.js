const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL
  });

  await client.connect();

  await client.query(`UPDATE "OrgMembership" SET "role" = 'PRODUCTION_DEPARTMENT' WHERE "role" = 'PRODUCTION_MANAGER';`);
  console.log('Migrated Memberships');

  await client.query(`UPDATE "TeamInvite" SET "role" = 'PRODUCTION_DEPARTMENT' WHERE "role" = 'PRODUCTION_MANAGER';`);
  console.log('Migrated TeamInvites');

  await client.end();
}

main().catch(console.error);
