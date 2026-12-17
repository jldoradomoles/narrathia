-- 004 — Retos de la pestaña Retos y ranking de Narras.
-- Se puede aplicar más de una vez.

-- El tipo de reto pasa de enum a texto con CHECK: así se pueden añadir tipos sin ALTER TYPE
-- (un valor nuevo de enum no se puede usar en la misma transacción que lo crea).
ALTER TABLE challenges ALTER COLUMN type TYPE TEXT USING type::text;
DROP TYPE IF EXISTS challenge_type;
ALTER TABLE challenges DROP CONSTRAINT IF EXISTS challenges_type_check;
ALTER TABLE challenges ADD CONSTRAINT challenges_type_check CHECK (type IN (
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
));

-- Datos de la pestaña Retos. audience nulo = el reto no sale en la pestaña.
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS audience TEXT
  CONSTRAINT challenges_audience_check CHECK (audience IN ('todos', 'expertos', 'club'));
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS is_monthly BOOLEAN NOT NULL DEFAULT false; -- se repite cada mes
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS genre_slugs TEXT[];                         -- para genre_books
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS art TEXT;                                   -- ilustración en la app
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS sort_order SMALLINT NOT NULL DEFAULT 0;

-- Un reto mensual se completa una vez por mes: period = 'YYYY-MM' (vacío en los demás).
ALTER TABLE user_challenges ADD COLUMN IF NOT EXISTS period TEXT NOT NULL DEFAULT '';
ALTER TABLE user_challenges DROP CONSTRAINT IF EXISTS user_challenges_user_id_challenge_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS user_challenges_user_challenge_period_key
  ON user_challenges (user_id, challenge_id, period);

-- Libros que el lector asigna a un reto manual.
CREATE TABLE IF NOT EXISTS challenge_books (
  user_id      UUID        NOT NULL REFERENCES users(id)      ON DELETE CASCADE,
  challenge_id UUID        NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  period       TEXT        NOT NULL DEFAULT '',
  book_id      UUID        NOT NULL REFERENCES books(id)      ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, challenge_id, period, book_id)
);

-- Las monedas se suman también cuando el reto se registra ya completado (INSERT).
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

DROP TRIGGER IF EXISTS trg_award_coins ON user_challenges;
CREATE TRIGGER trg_award_coins
  AFTER INSERT OR UPDATE OF status ON user_challenges
  FOR EACH ROW EXECUTE FUNCTION award_coins_on_challenge();

-- Retos de la pestaña. Al volver a aplicar la migración se actualizan sus textos.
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
   'club_posts', 5, NULL, 'club', false, 'chat', 2, true, 'bronce', 2)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title, description = EXCLUDED.description, type = EXCLUDED.type,
  target_value = EXCLUDED.target_value, genre_slugs = EXCLUDED.genre_slugs, audience = EXCLUDED.audience,
  is_monthly = EXCLUDED.is_monthly, art = EXCLUDED.art, sort_order = EXCLUDED.sort_order,
  narra_tier = EXCLUDED.narra_tier, narra_quantity = EXCLUDED.narra_quantity;
