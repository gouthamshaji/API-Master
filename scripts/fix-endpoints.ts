import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as never);

async function main() {
  const apis = await prisma.api.findMany({
    where: { deletedAt: null },
    select: { id: true, slug: true, endpoint: true },
  });

  for (const api of apis) {
    if (!api.endpoint.startsWith('http')) {
      const newEndpoint = 'https://api.example.com' + api.endpoint;
      await prisma.api.update({ where: { id: api.id }, data: { endpoint: newEndpoint } });
      console.log(`Fixed: ${api.slug} -> ${newEndpoint}`);
    }
  }

  await prisma.$disconnect();
  console.log('Done');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
