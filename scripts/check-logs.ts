import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as never);

async function main() {
  // Check columns in request_logs
  const cols = await prisma.$queryRawUnsafe<{ column_name: string; data_type: string }[]>(
    `SELECT column_name, data_type FROM information_schema.columns
     WHERE table_name = 'request_logs' ORDER BY ordinal_position`
  );
  console.log('request_logs columns:', cols.map((c) => `${c.column_name}:${c.data_type}`).join(', '));

  // Count logs
  const count = await prisma.requestLog.count();
  console.log('Total requestLogs:', count);

  // Try a basic find
  try {
    const logs = await prisma.requestLog.findMany({
      take: 1,
      include: {
        user: { select: { id: true, name: true, email: true } },
        api:  { select: { id: true, name: true, slug: true } },
      },
    });
    console.log('Sample log:', JSON.stringify(logs[0], null, 2));
  } catch (e) {
    console.error('Query error:', e);
  }

  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
