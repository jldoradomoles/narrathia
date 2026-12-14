import { Client } from 'pg';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// Uso: npx tsx db/apply-migration.ts db/migrations/001-catalogue-indexes.sql
dotenv.config({ path: resolve(process.cwd(), '.env.local') });

const file = process.argv[2];
if (!file) {
  console.error('❌ Indica el archivo de la migración.');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL no está definida');
  process.exit(1);
}

async function apply() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(readFileSync(resolve(process.cwd(), file), 'utf-8'));
    console.log(`✓ Migración aplicada: ${file} (rama ${process.env.NEON_BRANCH ?? 'desconocida'})`);
  } catch (e: any) {
    console.error('❌ Error:', e.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

apply();
