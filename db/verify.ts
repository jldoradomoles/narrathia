import { neon } from '@neondatabase/serverless';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL no está definida en .env.local');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

const EXPECTED_TABLES = [
  'users',
  'books',
  'genres',
  'book_genres',
  'user_books',
  'user_favorite_genres',
  'reviews',
  'diary_entries',
  'reader_levels',
  'challenges',
  'user_challenges',
  'user_coins',
  'clubs',
  'club_members',
  'club_books',
  'posts',
  'post_likes',
  'comments',
  'user_follows',
  // Migración 002
  'isbn_lookups',
  'api_rate_limits',
  // Migración 004
  'challenge_books',
  // Migración 007
  'annual_reading_winners',
  'annual_reading_results',
  // Migración 008
  'admin_actions',
];

async function verify() {
  await sql`SELECT 1`;
  console.log('✓ Conexión a Neon correcta\n');

  const rows = await sql`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename;
  `;

  const found = rows.map((r) => r.tablename as string);
  console.log(`✓ Tablas encontradas (${found.length}):`);
  found.forEach((t) => console.log(`  - ${t}`));

  const missing = EXPECTED_TABLES.filter((t) => !found.includes(t));
  if (missing.length > 0) {
    console.error(`\n❌ Tablas que faltan (${missing.length}):`);
    missing.forEach((t) => console.error(`  - ${t}`));
    process.exit(1);
  }

  console.log('\n✅ Todas las tablas del schema están presentes.');
}

verify().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
