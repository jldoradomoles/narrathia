-- ============================================================
-- Narrathia — PostgreSQL Schema (Neon)
-- ============================================================
-- Fases:
--   FASE 1 (MVP)       — users, books, genres, user_books,
--                        reviews, diary_entries
--   FASE 2 (Juegos)    — challenges, user_challenges,
--                        achievements, user_achievements
--   FASE 3 (Comunidad) — clubs, club_members, club_books,
--                        posts, comments, user_follows
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------

CREATE TYPE reading_status   AS ENUM ('want', 'reading', 'finished', 'abandoned');
CREATE TYPE book_type        AS ENUM ('book', 'comic', 'manga', 'graphic_novel');
CREATE TYPE challenge_status AS ENUM ('active', 'completed', 'failed', 'abandoned');
CREATE TYPE club_role        AS ENUM ('admin', 'member');
CREATE TYPE user_role        AS ENUM ('user', 'admin');
CREATE TYPE narra_tier       AS ENUM ('bronce', 'plata', 'oro');

-- ------------------------------------------------------------
-- Trigger: actualiza updated_at automáticamente
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FASE 1 — Núcleo
-- ============================================================

-- Niveles de lector (catálogo del sistema)
-- min_books = libros con status='finished' necesarios para alcanzar el nivel.
CREATE TABLE reader_levels (
  id          SERIAL  PRIMARY KEY,
  slug        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  min_books   INTEGER NOT NULL,
  description TEXT,
  icon        TEXT
);

INSERT INTO reader_levels (slug, name, min_books, description) VALUES
  ('aprendiz',            'Aprendiz',            0,   'Acabas de abrir el primer libro'),
  ('raton-de-biblioteca', 'Ratón de biblioteca', 5,   'Los libros empiezan a ser parte de tu vida'),
  ('mente-curiosa',       'Mente curiosa',       15,  'Recorres géneros y descubres nuevos mundos'),
  ('alma-aventurera',     'Alma aventurera',     30,  'Cada libro es una nueva aventura'),
  ('trotamundos',         'Trotamundos',         50,  'Viajas entre historias sin parar'),
  ('cuentacuentos',       'Cuentacuentos',       75,  'Las historias forman parte de ti'),
  ('guia',                'Guía',                100, 'Guardas el saber de cien libros'),
  ('prodigio',            'Prodigio',            150, 'Dominas el arte de leer'),
  ('leyenda',             'Leyenda',             200, 'Tu nombre vive entre las páginas');

-- Usuarios sincronizados desde Clerk vía webhook
CREATE TABLE users (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id     TEXT        NOT NULL UNIQUE,
  username     TEXT        NOT NULL UNIQUE,
  display_name TEXT        NOT NULL,
  bio          TEXT,
  avatar_url   TEXT,
  role         user_role   NOT NULL DEFAULT 'user',
  -- baneo en modo solo lectura (nulo = no baneado); ver admin_actions
  banned_at    TIMESTAMPTZ,
  ban_reason   TEXT,
  -- nivel cacheado; se actualiza automáticamente al terminar libros
  level_id     INTEGER     REFERENCES reader_levels(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Catálogo global de libros y cómics
CREATE TABLE books (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title          TEXT        NOT NULL,
  author         TEXT        NOT NULL,
  type           book_type   NOT NULL DEFAULT 'book',
  isbn           TEXT,
  synopsis       TEXT,
  cover_url      TEXT,
  page_count     INTEGER,
  published_date DATE,
  publisher      TEXT,
  language       TEXT        NOT NULL DEFAULT 'es',
  -- valoración agregada; se recalcula con trigger en reviews
  avg_rating     NUMERIC(3,2),
  rating_count   INTEGER     NOT NULL DEFAULT 0,
  rating_sum     INTEGER     NOT NULL DEFAULT 0,   -- suma de notas; la media es rating_sum / rating_count. Migración 002.
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Búsqueda de texto completo sobre título
CREATE INDEX books_title_fts_idx ON books USING gin(to_tsvector('spanish', title));
CREATE INDEX books_author_idx    ON books (author);

-- Un ISBN no puede repetirse (los libros sin ISBN sí). Migración 001.
CREATE UNIQUE INDEX books_isbn_key ON books (isbn);

-- Búsqueda por título o autor con ILIKE '%texto%' (trigramas). Migración 001.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX books_title_trgm_idx  ON books USING gin (title gin_trgm_ops);
CREATE INDEX books_author_trgm_idx ON books USING gin (author gin_trgm_ops);

-- Lo que contestaron Google Books y Open Library para cada ISBN (result NULL: nadie lo conoce). Migración 002.
CREATE TABLE isbn_lookups (
  isbn       TEXT        PRIMARY KEY,
  result     JSONB,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usos de cada acción limitada por persona y ventana de tiempo. Migración 002.
CREATE TABLE api_rate_limits (
  clerk_id     TEXT        NOT NULL,
  action       TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count        INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (clerk_id, action, window_start)
);

-- Géneros (catálogo normalizado)
CREATE TABLE genres (
  id   SERIAL PRIMARY KEY,
  slug TEXT   NOT NULL UNIQUE,
  name TEXT   NOT NULL
);

INSERT INTO genres (slug, name) VALUES
  -- Ficción
  ('aventuras',          'Aventuras'),
  ('ciencia-ficcion',    'Ciencia ficción'),
  ('distopia',           'Distopía'),
  ('fantasia',           'Fantasía'),
  ('novela-historica',   'Novela histórica'),
  ('novela-negra',       'Novela negra'),
  ('romantica',          'Romántica'),
  ('terror',             'Terror'),
  ('thriller',           'Thriller'),
  ('misterio',           'Misterio'),
  ('realismo-magico',    'Realismo mágico'),
  ('drama',              'Drama'),
  ('humor',              'Humor'),
  ('contemporanea',      'Contemporánea'),
  -- Clásicos y literatura
  ('clasicos',           'Clásicos'),
  ('poesia',             'Poesía'),
  ('teatro',             'Teatro'),
  ('cuento',             'Cuento'),
  -- No ficción
  ('autobiografia',      'Autobiografía'),
  ('biografia',          'Biografía'),
  ('ensayo',             'Ensayo'),
  ('historia',           'Historia'),
  ('ciencia',            'Ciencia'),
  ('naturaleza',         'Naturaleza'),
  ('viajes',             'Viajes'),
  ('desarrollo-personal','Desarrollo personal'),
  ('filosofia',          'Filosofía'),
  ('psicologia',         'Psicología'),
  ('gastronomia',        'Gastronomía'),
  -- Infantil y juvenil
  ('infantil',           'Infantil'),
  ('juvenil',            'Juvenil'),
  -- Formato gráfico
  ('comic',              'Cómic'),
  ('manga',              'Manga'),
  ('novela-grafica',     'Novela gráfica'),
  ('manhwa',             'Manhwa');

-- Relación libro ↔ géneros (N:M)
CREATE TABLE book_genres (
  book_id  UUID    NOT NULL REFERENCES books(id)  ON DELETE CASCADE,
  genre_id INTEGER NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, genre_id)
);

-- Biblioteca personal: relación usuario ↔ libro
CREATE TABLE user_books (
  id           UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id      UUID           NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  status       reading_status NOT NULL DEFAULT 'want',
  current_page INTEGER,
  start_date   DATE,
  end_date     DATE,
  is_favorite  BOOLEAN        NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ    NOT NULL DEFAULT now(),
  UNIQUE (user_id, book_id)
);

CREATE INDEX user_books_user_id_idx ON user_books (user_id);
CREATE INDEX user_books_status_idx  ON user_books (user_id, status);

CREATE TRIGGER trg_user_books_updated_at
  BEFORE UPDATE ON user_books
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Actualiza users.level_id cuando el recuento de libros leídos cambia
CREATE OR REPLACE FUNCTION sync_user_level()
RETURNS TRIGGER AS $$
DECLARE
  target_user_id UUID;
  books_read     INTEGER;
  new_level_id   INTEGER;
BEGIN
  target_user_id := COALESCE(NEW.user_id, OLD.user_id);

  SELECT COUNT(*) INTO books_read
  FROM user_books
  WHERE user_id = target_user_id AND status = 'finished';

  SELECT id INTO new_level_id
  FROM reader_levels
  WHERE min_books <= books_read
  ORDER BY min_books DESC
  LIMIT 1;

  UPDATE users SET level_id = new_level_id WHERE id = target_user_id;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_user_level
  AFTER INSERT OR UPDATE OF status OR DELETE ON user_books
  FOR EACH ROW EXECUTE FUNCTION sync_user_level();

-- Géneros favoritos del usuario
CREATE TABLE user_favorite_genres (
  user_id  UUID    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  genre_id INTEGER NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, genre_id)
);

-- Reseña personal: se crea una vez al terminar un libro.
-- La valoración aquí es la que alimenta avg_rating en books.
CREATE TABLE reviews (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id    UUID        NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  rating     SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body       TEXT,                              -- reseña personal en texto (opcional)
  start_date DATE,                             -- fecha en que el usuario empezó el libro
  end_date   DATE,                             -- fecha en que el usuario terminó el libro
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, book_id)                    -- una reseña por usuario por libro
);

CREATE INDEX reviews_book_idx ON reviews (book_id);
CREATE INDEX reviews_user_idx ON reviews (user_id, created_at DESC);

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON reviews
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Actualiza rating_sum, rating_count y avg_rating de books con cada cambio en reviews,
-- sumando y restando la nota en lugar de releer todas las reseñas del libro. Migración 002.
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

CREATE TRIGGER trg_sync_book_rating
  AFTER INSERT OR UPDATE OF rating, book_id OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION sync_book_rating();

-- Entradas del diario lector (notas durante la lectura, no al terminar)
CREATE TABLE diary_entries (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id    UUID        NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  entry_date DATE        NOT NULL DEFAULT CURRENT_DATE,
  notes      TEXT,
  quote      TEXT,
  emotions   TEXT[]      NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX diary_entries_user_date_idx ON diary_entries (user_id, entry_date DESC);

CREATE TRIGGER trg_diary_entries_updated_at
  BEFORE UPDATE ON diary_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- FASE 2 — Gamificación
-- ============================================================

-- Retos de lectura (del sistema o creados por usuarios).
-- type es texto con CHECK (antes un enum; migración 004). audience nulo = el reto no sale en la pestaña Retos.
CREATE TABLE challenges (
  id            UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT           UNIQUE,
  title         TEXT           NOT NULL,
  description   TEXT,
  type          TEXT           NOT NULL
                CONSTRAINT challenges_type_check CHECK (type IN (
                  'books_count',    -- terminar X libros
                  'pages_count',    -- leer X páginas en total
                  'genre_variety',  -- leer libros de X géneros distintos
                  'author_variety', -- leer libros de X autores distintos
                  'reviews_count',  -- escribir X reseñas
                  'diary_entries',  -- escribir X entradas en el diario
                  'streak_days',    -- escribir entradas en el diario X días seguidos
                  'new_genre',      -- terminar X libros de un género que no habías leído antes
                  'genre_books',    -- terminar X libros de los géneros de genre_slugs
                  'club_books',     -- terminar X libros leídos en alguno de tus clubs
                  'club_posts',     -- escribir X mensajes en el muro de tus clubs
                  'manual'          -- el lector elige qué libros terminados cumplen el reto
                )),
  target_value  INTEGER        NOT NULL,
  duration_days INTEGER,                      -- null = sin límite de tiempo
  is_system     BOOLEAN        NOT NULL DEFAULT true,
  created_by    UUID           REFERENCES users(id) ON DELETE SET NULL,
  -- monedas que otorga al completarse (también son las Narras del ranking)
  narra_tier    narra_tier     NOT NULL DEFAULT 'bronce',
  narra_quantity SMALLINT      NOT NULL DEFAULT 1 CHECK (narra_quantity > 0),
  -- pestaña Retos (migración 004)
  audience      TEXT           CONSTRAINT challenges_audience_check
                CHECK (audience IN ('todos', 'expertos', 'club', 'comunidad')),  -- comunidad: migración 005
  is_monthly    BOOLEAN        NOT NULL DEFAULT false,  -- se repite cada mes
  genre_slugs   TEXT[],                                 -- para genre_books
  art           TEXT,                                   -- ilustración en la app
  image_url     TEXT,                                   -- imagen subida por quien lo crea (migración 006)
  sort_order    SMALLINT       NOT NULL DEFAULT 0,
  -- días (incluidos) en que cuenta un reto creado por un lector; nulos en los de Narrathia (migración 005)
  starts_on     DATE,
  ends_on       DATE,
  created_at    TIMESTAMPTZ    NOT NULL DEFAULT now()
);

-- Para contar los retos que cada lector crea al mes (máximo uno). Migración 005.
CREATE INDEX challenges_created_by_idx ON challenges (created_by, created_at);

-- Participación del usuario en un reto. Un reto mensual se completa una vez por mes:
-- period = 'YYYY-MM' (vacío en los demás). Migración 004.
CREATE TABLE user_challenges (
  id           UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID             NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  challenge_id UUID             NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  period       TEXT             NOT NULL DEFAULT '',
  status       challenge_status NOT NULL DEFAULT 'active',
  progress     INTEGER          NOT NULL DEFAULT 0,
  started_at   TIMESTAMPTZ      NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX user_challenges_user_idx ON user_challenges (user_id, status);
CREATE UNIQUE INDEX user_challenges_user_challenge_period_key ON user_challenges (user_id, challenge_id, period);

-- Libros que el lector asigna a un reto manual. Migración 004.
CREATE TABLE challenge_books (
  user_id      UUID        NOT NULL REFERENCES users(id)      ON DELETE CASCADE,
  challenge_id UUID        NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  period       TEXT        NOT NULL DEFAULT '',
  book_id      UUID        NOT NULL REFERENCES books(id)      ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, challenge_id, period, book_id)
);

-- Reto anual «Más libros leídos del año» (migración 007): se cierra el 31-12 a las 12:00, hora de España.
-- Una fila por año cerrado; user_id nulo = nadie terminó ningún libro. celebrated_at: el ganador ya vio el confeti.
CREATE TABLE annual_reading_winners (
  year          SMALLINT    PRIMARY KEY,
  user_id       UUID        REFERENCES users(id) ON DELETE SET NULL,
  books_count   INTEGER     NOT NULL DEFAULT 0,
  closed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  celebrated_at TIMESTAMPTZ
);

-- Clasificación final de cada año cerrado.
CREATE TABLE annual_reading_results (
  year        SMALLINT NOT NULL,
  user_id     UUID     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position    INTEGER  NOT NULL,
  books_count INTEGER  NOT NULL,
  PRIMARY KEY (year, user_id)
);

CREATE INDEX annual_reading_results_position_idx ON annual_reading_results (year, position);

-- Monedas acumuladas por el usuario (una fila por tier)
CREATE TABLE user_coins (
  user_id  UUID       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier     narra_tier NOT NULL,
  quantity INTEGER    NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (user_id, tier)
);

-- Suma las monedas del reto al completarse
CREATE OR REPLACE FUNCTION award_coins_on_challenge()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND (TG_OP = 'INSERT' OR OLD.status <> 'completed') THEN
    INSERT INTO user_coins (user_id, tier, quantity)
    SELECT NEW.user_id, c.narra_tier, c.narra_quantity
    FROM challenges c
    WHERE c.id = NEW.challenge_id
    ON CONFLICT (user_id, tier) DO UPDATE
      SET quantity = user_coins.quantity + EXCLUDED.quantity;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_award_coins
  AFTER INSERT OR UPDATE OF status ON user_challenges
  FOR EACH ROW EXECUTE FUNCTION award_coins_on_challenge();

-- Retos de la pestaña Retos.
INSERT INTO challenges
  (slug, title, description, type, target_value, genre_slugs, audience, is_monthly, art, sort_order, is_system, narra_tier, narra_quantity)
VALUES
  ('descubre-un-genero', 'Descubre un género', 'Lee un libro de un género diferente al habitual.',
   'new_genre', 1, NULL, 'todos', true, 'books', 1, true, 'bronce', 2),
  ('la-vuelta-al-mundo', 'La vuelta al mundo', 'Lee una historia ambientada en otro país o cultura.',
   'manual', 1, NULL, 'todos', false, 'globe', 2, true, 'bronce', 3),
  ('del-libro-a-la-pantalla', 'Del libro a la pantalla', 'Lee un libro que tenga adaptación (cine o serie).',
   'manual', 1, NULL, 'todos', false, 'clapper', 3, true, 'bronce', 2),
  ('grandes-de-la-historia', 'Grandes de la Historia', 'Lee una novela histórica o una biografía.',
   'genre_books', 1, ARRAY['novela-historica', 'historia', 'biografia', 'autobiografia'], 'todos', false, 'laurel', 4, true, 'bronce', 3),
  ('maraton-lector', 'Maratón lector', 'Termina 10 libros.',
   'books_count', 10, NULL, 'expertos', false, 'stack', 1, true, 'plata', 5),
  ('devorador-de-paginas', 'Devorador de páginas', 'Lee 3000 páginas entre todos tus libros terminados.',
   'pages_count', 3000, NULL, 'expertos', false, 'pages', 2, true, 'plata', 5),
  ('explorador-de-generos', 'Explorador de géneros', 'Termina libros de 6 géneros distintos.',
   'genre_variety', 6, NULL, 'expertos', false, 'compass', 3, true, 'plata', 4),
  ('critica-literaria', 'Crítica literaria', 'Escribe 10 reseñas de tus lecturas.',
   'reviews_count', 10, NULL, 'expertos', false, 'quill', 4, true, 'plata', 4),
  ('lectura-compartida', 'Lectura compartida', 'Termina un libro que se haya leído en uno de tus clubs.',
   'club_books', 1, NULL, 'club', false, 'club', 1, true, 'bronce', 3),
  ('voz-del-club', 'La voz del club', 'Escribe 5 mensajes en el muro de tus clubs.',
   'club_posts', 5, NULL, 'club', false, 'chat', 2, true, 'bronce', 2);

-- ============================================================
-- FASE 3 — Comunidad
-- ============================================================

-- Clubs de lectura
CREATE TABLE clubs (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  description TEXT,
  cover_url   TEXT,
  is_public   BOOLEAN     NOT NULL DEFAULT true,
  creator_id  UUID        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_clubs_updated_at
  BEFORE UPDATE ON clubs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Miembros del club
CREATE TABLE club_members (
  club_id   UUID        NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id   UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role      club_role   NOT NULL DEFAULT 'member',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, user_id)
);

CREATE INDEX club_members_user_idx ON club_members (user_id);

-- Libros del club (actuales e históricos)
CREATE TABLE club_books (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id    UUID        NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  book_id    UUID        NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  added_by   UUID        REFERENCES users(id) ON DELETE SET NULL,
  start_date DATE,
  end_date   DATE,
  is_current BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Posts del foro (global o de un club)
CREATE TABLE posts (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  club_id    UUID        REFERENCES clubs(id) ON DELETE CASCADE,  -- null = foro global
  book_id    UUID        REFERENCES books(id) ON DELETE SET NULL, -- enlace opcional a un libro
  title      TEXT,                                                -- opcional (migración 003)
  content    TEXT        NOT NULL,
  image_url  TEXT,                                                -- imagen subida, opcional (migración 006)
  category   TEXT        NOT NULL DEFAULT 'varios'
             CONSTRAINT posts_category_check CHECK (category IN ('recomendaciones', 'preguntas', 'varios')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX posts_club_idx ON posts (club_id, created_at DESC);
CREATE INDEX posts_user_idx ON posts (user_id,  created_at DESC);
-- Foro global, con o sin filtro de categoría. Migración 003.
CREATE INDEX posts_global_idx ON posts (created_at DESC) WHERE club_id IS NULL;
CREATE INDEX posts_global_category_idx ON posts (category, created_at DESC) WHERE club_id IS NULL;

CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Me gusta en posts
CREATE TABLE post_likes (
  post_id    UUID        NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX post_likes_user_idx ON post_likes (user_id);

-- Comentarios de posts
CREATE TABLE comments (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id    UUID        NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX comments_post_idx ON comments (post_id, created_at ASC);

CREATE TRIGGER trg_comments_updated_at
  BEFORE UPDATE ON comments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seguidores
CREATE TABLE user_follows (
  follower_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE INDEX user_follows_following_idx ON user_follows (following_id);

-- Acciones de los administradores desde el panel (borrar contenido, banear, editar libros)
CREATE TABLE admin_actions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    UUID        REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT        NOT NULL,
  target_type TEXT        NOT NULL,
  target_id   TEXT        NOT NULL,
  details     JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX admin_actions_created_at_idx ON admin_actions (created_at DESC);
