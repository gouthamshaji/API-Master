import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL may not be available at build time (e.g. Vercel CI).
// prisma generate only needs the schema — not a real DB connection —
// so we fall back to a placeholder that satisfies the config parser.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/placeholder',
  },
});
