import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const q          = typeof req.query.q      === 'string' ? req.query.q.trim()      : null;
  const genre      = typeof req.query.genre  === 'string' ? req.query.genre.trim()  : null;
  const typeFilter = typeof req.query.type   === 'string' ? req.query.type.trim()   : null;
  const limit      = Math.min(parseInt(req.query.limit  as string) || 20, 50);
  const offset     = parseInt(req.query.offset as string) || 0;
  const qPattern   = q ? `%${q}%` : null;

  const sql = neon(process.env.DATABASE_URL!);

  const [items, countRows] = await Promise.all([
    sql`
      SELECT
        b.id, b.title, b.author, b.type, b.cover_url,
        b.avg_rating, b.rating_count,
        COALESCE(
          json_agg(json_build_object('slug', g.slug, 'name', g.name))
          FILTER (WHERE g.id IS NOT NULL),
          '[]'
        ) AS genres
      FROM books b
      LEFT JOIN book_genres bg ON bg.book_id = b.id
      LEFT JOIN genres g ON g.id = bg.genre_id
      WHERE
        (${qPattern}::text IS NULL OR b.title ILIKE ${qPattern} OR b.author ILIKE ${qPattern})
        AND (${genre}::text IS NULL OR EXISTS (
          SELECT 1 FROM book_genres bg2
          JOIN genres g2 ON g2.id = bg2.genre_id
          WHERE bg2.book_id = b.id AND g2.slug = ${genre}
        ))
        AND (${typeFilter}::text IS NULL OR b.type::text = ${typeFilter})
      GROUP BY b.id
      ORDER BY b.title
      LIMIT ${limit} OFFSET ${offset}
    `,
    sql`
      SELECT COUNT(*)::int AS total
      FROM books b
      WHERE
        (${qPattern}::text IS NULL OR b.title ILIKE ${qPattern} OR b.author ILIKE ${qPattern})
        AND (${genre}::text IS NULL OR EXISTS (
          SELECT 1 FROM book_genres bg2
          JOIN genres g2 ON g2.id = bg2.genre_id
          WHERE bg2.book_id = b.id AND g2.slug = ${genre}
        ))
        AND (${typeFilter}::text IS NULL OR b.type::text = ${typeFilter})
    `,
  ]);

  return res.status(200).json({
    items: items.map((r) => ({
      id:          r.id,
      title:       r.title,
      author:      r.author,
      type:        r.type,
      coverUrl:    r.cover_url,
      avgRating:   r.avg_rating,
      ratingCount: r.rating_count,
      genres:      r.genres,
    })),
    total:  countRows[0].total,
    limit,
    offset,
  });
}
