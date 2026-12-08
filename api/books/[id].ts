import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const id = req.query.id as string;
  const sql = neon(process.env.DATABASE_URL!);

  const rows = await sql`
    SELECT
      b.id, b.title, b.author, b.type, b.isbn,
      b.synopsis, b.cover_url, b.page_count, b.published_date,
      b.publisher, b.language, b.avg_rating, b.rating_count, b.created_at,
      COALESCE(
        json_agg(json_build_object('slug', g.slug, 'name', g.name))
        FILTER (WHERE g.id IS NOT NULL),
        '[]'
      ) AS genres
    FROM books b
    LEFT JOIN book_genres bg ON bg.book_id = b.id
    LEFT JOIN genres g ON g.id = bg.genre_id
    WHERE b.id = ${id}
    GROUP BY b.id
  `;

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Book not found' });
  }

  const r = rows[0];
  return res.status(200).json({
    id:            r.id,
    title:         r.title,
    author:        r.author,
    type:          r.type,
    isbn:          r.isbn,
    synopsis:      r.synopsis,
    coverUrl:      r.cover_url,
    pageCount:     r.page_count,
    publishedDate: r.published_date,
    publisher:     r.publisher,
    language:      r.language,
    avgRating:     r.avg_rating,
    ratingCount:   r.rating_count,
    createdAt:     r.created_at,
    genres:        r.genres,
  });
}
