-- 002: caché de búsquedas por ISBN, límites de uso y nota media incremental.
-- Se puede aplicar más de una vez.

-- Lo que contestaron Google Books y Open Library para cada ISBN.
-- result NULL: ningún catálogo lo conoce. La API lo vuelve a preguntar pasado un día
-- (si no lo conocían) o 30 días (si lo conocían).
CREATE TABLE IF NOT EXISTS isbn_lookups (
  isbn       TEXT        PRIMARY KEY,
  result     JSONB,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cuántas veces ha usado cada persona una acción limitada en cada ventana de tiempo.
-- La API borra las ventanas de más de dos días de esa persona cada vez que cuenta.
CREATE TABLE IF NOT EXISTS api_rate_limits (
  clerk_id     TEXT        NOT NULL,
  action       TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count        INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (clerk_id, action, window_start)
);

-- Nota media incremental: suma de notas por libro, para no releer todas las reseñas en cada cambio.
ALTER TABLE books ADD COLUMN IF NOT EXISTS rating_sum INTEGER NOT NULL DEFAULT 0;

-- Pone al día suma, recuento y media con las reseñas que ya existen.
UPDATE books b SET
  rating_sum   = COALESCE(r.total, 0),
  rating_count = COALESCE(r.n, 0),
  avg_rating   = CASE WHEN COALESCE(r.n, 0) > 0 THEN ROUND(r.total::NUMERIC / r.n, 2) END
FROM books b2
LEFT JOIN (SELECT book_id, SUM(rating)::int AS total, COUNT(*)::int AS n FROM reviews GROUP BY book_id) r
  ON r.book_id = b2.id
WHERE b.id = b2.id;

CREATE OR REPLACE FUNCTION sync_book_rating()
RETURNS TRIGGER AS $$
BEGIN
  -- Cambio de nota en el mismo libro: una sola actualización.
  IF TG_OP = 'UPDATE' AND NEW.book_id = OLD.book_id THEN
    UPDATE books SET
      rating_sum = rating_sum + NEW.rating - OLD.rating,
      avg_rating = ROUND((rating_sum + NEW.rating - OLD.rating)::NUMERIC / NULLIF(rating_count, 0), 2)
    WHERE id = NEW.book_id;
    RETURN NULL;
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    UPDATE books SET
      rating_sum   = rating_sum - OLD.rating,
      rating_count = rating_count - 1,
      avg_rating   = ROUND((rating_sum - OLD.rating)::NUMERIC / NULLIF(rating_count - 1, 0), 2)
    WHERE id = OLD.book_id;
  END IF;

  IF TG_OP IN ('UPDATE', 'INSERT') THEN
    UPDATE books SET
      rating_sum   = rating_sum + NEW.rating,
      rating_count = rating_count + 1,
      avg_rating   = ROUND((rating_sum + NEW.rating)::NUMERIC / (rating_count + 1), 2)
    WHERE id = NEW.book_id;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- También cuando una reseña cambia de libro.
DROP TRIGGER IF EXISTS trg_sync_book_rating ON reviews;
CREATE TRIGGER trg_sync_book_rating
  AFTER INSERT OR UPDATE OF rating, book_id OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION sync_book_rating();
