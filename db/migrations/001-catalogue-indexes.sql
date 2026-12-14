-- 001: índices del catálogo. Se puede aplicar más de una vez.

-- Un ISBN no puede repetirse: dos altas simultáneas del mismo libro no lo duplican.
-- Los libros sin ISBN (NULL) no cuentan como repetidos.
-- Falla si ya hay ISBN repetidos: búscalos antes con
--   SELECT isbn, COUNT(*) FROM books WHERE isbn IS NOT NULL GROUP BY isbn HAVING COUNT(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS books_isbn_key ON books (isbn);

-- Trigramas: la búsqueda por título o autor (ILIKE '%texto%') usa estos índices
-- en lugar de leer todo el catálogo.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS books_title_trgm_idx  ON books USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS books_author_trgm_idx ON books USING gin (author gin_trgm_ops);
