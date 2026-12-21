-- 010 — La pestaña Retos pasa a tener solo cinco retos mensuales (y el reto anual, que no es una fila).
-- Se puede aplicar más de una vez.

-- Tipo nuevo: mensajes y comentarios en el foro global.
ALTER TABLE challenges DROP CONSTRAINT IF EXISTS challenges_type_check;
ALTER TABLE challenges ADD CONSTRAINT challenges_type_check CHECK (type IN (
  'books_count', 'pages_count', 'genre_variety', 'author_variety', 'reviews_count', 'diary_entries', 'streak_days',
  'new_genre', 'genre_books', 'club_books', 'club_posts', 'forum_posts', 'manual'
));

-- Los retos anteriores y los creados por los lectores dejan de salir. No se borran: con ellos se irían
-- las Narras ya ganadas, que el ranking suma desde user_challenges.
UPDATE challenges SET audience = NULL
 WHERE audience IS NOT NULL
   AND (slug IS NULL OR slug NOT IN
        ('mensual-explorador', 'mensual-clasicos', 'mensual-critico', 'mensual-voz', 'mensual-manga'));

-- Retos de la pestaña. Son filas nuevas para no cambiar el premio de los que ya se completaron.
INSERT INTO challenges
  (slug, title, description, type, target_value, genre_slugs, audience, is_monthly, art, sort_order, is_system, narra_tier, narra_quantity)
VALUES
  ('mensual-explorador', 'Explorador de géneros', 'Atrévete con algo diferente. Lee un libro de un género que no suelas elegir.',
   'new_genre', 1, NULL, 'todos', true, 'compass', 1, true, 'bronce', 2),
  ('mensual-clasicos', 'Viaje a los clásicos', 'Descubre una obra imprescindible de la literatura y déjate sorprender por su historia.',
   'genre_books', 1, ARRAY['clasicos'], 'todos', true, 'laurel', 2, true, 'bronce', 3),
  ('mensual-critico', 'Crítico literario', 'Comparte tus opiniones: escribe y publica reseñas de los libros que lees.',
   'reviews_count', 3, NULL, 'todos', true, 'quill', 3, true, 'plata', 4),
  ('mensual-voz', 'Voz de Narrathia', 'Participa en los foros, comparte recomendaciones y aporta tus opiniones a la comunidad.',
   'forum_posts', 5, NULL, 'todos', true, 'chat', 4, true, 'bronce', 2),
  ('mensual-manga', 'Mundo manga', 'Adéntrate en el universo del manga. Lee y registra tus mangas favoritos.',
   'genre_books', 1, ARRAY['manga'], 'todos', true, 'manga', 5, true, 'bronce', 2)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title, description = EXCLUDED.description, type = EXCLUDED.type,
  target_value = EXCLUDED.target_value, genre_slugs = EXCLUDED.genre_slugs, audience = EXCLUDED.audience,
  is_monthly = EXCLUDED.is_monthly, art = EXCLUDED.art, sort_order = EXCLUDED.sort_order,
  narra_tier = EXCLUDED.narra_tier, narra_quantity = EXCLUDED.narra_quantity;
