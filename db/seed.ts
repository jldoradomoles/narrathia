import { neon } from '@neondatabase/serverless';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { resolve } from 'path';

dotenv.config({ path: '.env.local' });

if (process.env.NEON_BRANCH !== 'dev') {
  console.error('❌ NEON_BRANCH no es "dev". Abortando para proteger la base de datos de producción.');
  console.error(`   Valor actual: ${process.env.NEON_BRANCH ?? '(no definido)'}`);
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL no está definida en .env.local');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

async function seed() {
  console.log('🌱 Iniciando seed en branch dev…\n');

  // ── Truncado ────────────────────────────────────────────────────────────────
  // reader_levels y genres son catálogo estático del schema; no se tocan.
  await sql`
    TRUNCATE TABLE
      user_follows, comments, post_likes, posts,
      club_books, club_members, clubs,
      user_coins, challenge_books, user_challenges,
      diary_entries, reviews, user_books,
      user_favorite_genres, book_genres, books, users
    RESTART IDENTITY CASCADE
  `;
  console.log('✓ Tablas truncadas\n');

  // El TRUNCATE … CASCADE de users también vacía challenges (created_by): se vuelven a crear
  // los retos de la pestaña Retos con el INSERT de la migración 010.
  const boardSql = readFileSync(resolve(process.cwd(), 'db/migrations/010-six-challenges.sql'), 'utf-8');
  await sql.query(boardSql.slice(boardSql.indexOf('INSERT INTO challenges')));
  console.log('✓ Retos de la pestaña Retos\n');

  // ── 1. users ─────────────────────────────────────────────────────────────────
  const userRows = await sql`
    INSERT INTO users (clerk_id, username, display_name, bio) VALUES
      ('seed_user_1', 'anagarcia',      'Ana García',      'Lectora empedernida y amante del realismo mágico'),
      ('seed_user_2', 'luciamartinez',  'Lucía Martínez',  'Explorando géneros desde la fantasía hasta el ensayo'),
      ('seed_user_3', 'carmenlopez',    'Carmen López',    'Los clásicos nunca pasan de moda'),
      ('seed_user_4', 'isabelfernandez','Isabel Fernández','Cómics, manga y novelas: todo cabe en mi estantería'),
      ('seed_user_5', 'mariarodriguez', 'María Rodríguez', 'Lectora nocturna y apasionada del thriller')
    RETURNING id
  `;
  const [u1, u2, u3, u4, u5] = userRows.map((r) => r.id as string);
  console.log(`✓ users: ${userRows.length} filas`);

  // ── 2. books ──────────────────────────────────────────────────────────────────
  const bookRows = await sql`
    INSERT INTO books (title, author, type, synopsis, page_count, published_date, language) VALUES
      ('La sombra del viento',     'Carlos Ruiz Zafón',      'book',         'Barcelona, 1945. Un joven descubre un libro misterioso en el Cementerio de los Libros Olvidados.',          544, '2001-04-05', 'es'),
      ('Cien años de soledad',     'Gabriel García Márquez', 'book',         'La historia de la familia Buendía a lo largo de siete generaciones en el mítico pueblo de Macondo.',       471, '1967-05-30', 'es'),
      ('Ficciones',                'Jorge Luis Borges',      'book',         'Colección de cuentos que exploran laberintos, espejos y bibliotecas infinitas.',                           224, '1944-01-01', 'es'),
      ('La casa de los espíritus', 'Isabel Allende',         'book',         'La saga de la familia Trueba a través de tres generaciones en un país latinoamericano.',                   448, '1982-01-01', 'es'),
      ('El nombre del viento',     'Patrick Rothfuss',       'book',         'La historia de Kvothe, un legendario mago, narrada en primera persona durante tres días.',               896, '2007-03-27', 'es'),
      ('El alquimista',            'Paulo Coelho',           'book',         'Un pastor andaluz viaja en busca de su leyenda personal hasta las pirámides de Egipto.',                  208, '1988-01-01', 'es'),
      ('Mafalda',                  'Quino',                  'comic',        'Las aventuras de una niña argentina curiosa que reflexiona sobre el mundo y sus problemas.',              320, '1964-01-01', 'es'),
      ('Maus',                     'Art Spiegelman',         'graphic_novel','Historia del Holocausto narrada con ratones como judíos y gatos como nazis.',                             296, '1991-01-01', 'en')
    RETURNING id
  `;
  const [b1, b2, b3, b4, b5, b6, b7, b8] = bookRows.map((r) => r.id as string);
  console.log(`✓ books: ${bookRows.length} filas`);

  // ── 3. book_genres ────────────────────────────────────────────────────────────
  const genreRows = await sql`SELECT id, slug FROM genres`;
  const genreId = (slug: string): number => {
    const row = genreRows.find((r) => r.slug === slug);
    if (!row) throw new Error(`Género no encontrado: ${slug}`);
    return row.id as number;
  };

  const bgRows = await sql`
    INSERT INTO book_genres (book_id, genre_id) VALUES
      (${b1}, ${genreId('misterio')}),
      (${b1}, ${genreId('novela-negra')}),
      (${b2}, ${genreId('realismo-magico')}),
      (${b2}, ${genreId('drama')}),
      (${b3}, ${genreId('cuento')}),
      (${b3}, ${genreId('clasicos')}),
      (${b4}, ${genreId('realismo-magico')}),
      (${b4}, ${genreId('novela-historica')}),
      (${b5}, ${genreId('fantasia')}),
      (${b5}, ${genreId('aventuras')}),
      (${b6}, ${genreId('desarrollo-personal')}),
      (${b6}, ${genreId('filosofia')}),
      (${b7}, ${genreId('comic')}),
      (${b7}, ${genreId('humor')}),
      (${b8}, ${genreId('novela-grafica')}),
      (${b8}, ${genreId('historia')}),
      (${b8}, ${genreId('drama')})
    RETURNING book_id
  `;
  console.log(`✓ book_genres: ${bgRows.length} filas`);

  // ── 4. user_favorite_genres ───────────────────────────────────────────────────
  const ufgRows = await sql`
    INSERT INTO user_favorite_genres (user_id, genre_id) VALUES
      (${u1}, ${genreId('realismo-magico')}),
      (${u1}, ${genreId('misterio')}),
      (${u2}, ${genreId('fantasia')}),
      (${u2}, ${genreId('ciencia-ficcion')}),
      (${u3}, ${genreId('clasicos')}),
      (${u3}, ${genreId('drama')}),
      (${u4}, ${genreId('comic')}),
      (${u4}, ${genreId('novela-grafica')}),
      (${u4}, ${genreId('manga')}),
      (${u5}, ${genreId('thriller')}),
      (${u5}, ${genreId('novela-negra')})
    RETURNING user_id
  `;
  console.log(`✓ user_favorite_genres: ${ufgRows.length} filas`);

  // ── 5. user_books ─────────────────────────────────────────────────────────────
  const ubRows = await sql`
    INSERT INTO user_books (user_id, book_id, status, current_page, start_date, end_date, is_favorite) VALUES
      (${u1}, ${b2}, 'finished', null, '2026-10-01', '2026-10-20', true),
      (${u1}, ${b1}, 'reading',  335,  '2026-11-02', null,         false),
      (${u1}, ${b4}, 'want',     null, null,         null,         false),
      (${u2}, ${b5}, 'finished', null, '2026-09-15', '2026-10-30', true),
      (${u2}, ${b3}, 'finished', null, '2026-10-05', '2026-10-25', false),
      (${u2}, ${b6}, 'reading',  120,  '2026-11-10', null,         false),
      (${u3}, ${b3}, 'finished', null, '2026-08-01', '2026-08-20', true),
      (${u3}, ${b2}, 'finished', null, '2026-09-01', '2026-09-30', true),
      (${u3}, ${b4}, 'reading',  200,  '2026-11-01', null,         false),
      (${u4}, ${b7}, 'finished', null, '2026-10-10', '2026-10-15', true),
      (${u4}, ${b8}, 'finished', null, '2026-10-20', '2026-11-01', true),
      (${u4}, ${b1}, 'want',     null, null,         null,         false),
      (${u5}, ${b1}, 'finished', null, '2026-09-05', '2026-10-01', true),
      (${u5}, ${b2}, 'want',     null, null,         null,         false),
      (${u5}, ${b5}, 'reading',  450,  '2026-11-15', null,         false)
    RETURNING id
  `;
  console.log(`✓ user_books: ${ubRows.length} filas`);

  // ── 6. reviews ────────────────────────────────────────────────────────────────
  const reviewRows = await sql`
    INSERT INTO reviews (user_id, book_id, rating, body, start_date, end_date) VALUES
      (${u1}, ${b2}, 5, 'Una obra maestra del realismo mágico. Macondo te envuelve desde la primera página.',                            '2026-10-01', '2026-10-20'),
      (${u2}, ${b5}, 5, 'Rothfuss construye un mundo increíble. Kvothe es uno de los mejores protagonistas que he leído.',               '2026-09-15', '2026-10-30'),
      (${u2}, ${b3}, 4, 'Borges desafía la mente en cada cuento. Algunos son más accesibles que otros, pero todos son brillantes.',      '2026-10-05', '2026-10-25'),
      (${u3}, ${b3}, 5, 'Perfecto. Borges en su máximo esplendor literario.',                                                            '2026-08-01', '2026-08-20'),
      (${u3}, ${b2}, 5, 'Leído por segunda vez y sigue emocionándome igual.',                                                            '2026-09-01', '2026-09-30'),
      (${u4}, ${b7}, 5, 'Mafalda es atemporal. Sus reflexiones sobre el mundo siguen siendo vigentes hoy.',                              '2026-10-10', '2026-10-15'),
      (${u4}, ${b8}, 5, 'Devastador y necesario. Maus merece todos los premios que ha ganado.',                                          '2026-10-20', '2026-11-01'),
      (${u5}, ${b1}, 4, 'La atmósfera de la Barcelona de posguerra está perfectamente recreada. Muy recomendable.',                      '2026-09-05', '2026-10-01')
    RETURNING id
  `;
  console.log(`✓ reviews: ${reviewRows.length} filas`);

  // ── 7. diary_entries ──────────────────────────────────────────────────────────
  const deRows = await sql`
    INSERT INTO diary_entries (user_id, book_id, entry_date, notes, quote, emotions) VALUES
      (${u1}, ${b1}, '2026-11-02', 'La atmósfera de Barcelona me atrapa. Ruiz Zafón tiene una prosa muy visual.',   null,                                                             ARRAY['curiosidad', 'entusiasmo']),
      (${u1}, ${b1}, '2026-11-10', 'El misterio se va complicando. No puedo soltar el libro.',                       'Los libros son espejos: solo vemos lo que ya llevamos dentro.',   ARRAY['intriga', 'emocion']),
      (${u2}, ${b6}, '2026-11-10', 'El viaje del pastor me recuerda mis propias búsquedas personales.',              null,                                                             ARRAY['reflexion', 'inspiracion']),
      (${u2}, ${b6}, '2026-11-18', 'Coelho simplifica mucho, pero hay verdades que resuenan.',                       'Cuando deseas algo, todo el universo conspira para lograrlo.',   ARRAY['esperanza']),
      (${u3}, ${b4}, '2026-11-05', 'Las mujeres de esta saga son inolvidables. Narrativa impresionante.',            null,                                                             ARRAY['admiracion', 'emocion']),
      (${u5}, ${b5}, '2026-11-18', 'Kvothe es un personaje fascinante. La Academia es un lugar que querría visitar.',null,                                                             ARRAY['entusiasmo', 'maravilla'])
    RETURNING id
  `;
  console.log(`✓ diary_entries: ${deRows.length} filas`);

  // ── 8. challenges ─────────────────────────────────────────────────────────────
  const challengeRows = await sql`
    INSERT INTO challenges (title, description, type, target_value, duration_days, is_system, narra_tier, narra_quantity) VALUES
      ('Leer 5 libros',         'Termina 5 libros para completar este reto.',         'books_count',   5,    null, true, 'bronce', 3),
      ('Leer 1000 páginas',     'Acumula 1000 páginas leídas.',                       'pages_count',   1000, 90,   true, 'plata',  2),
      ('Explorar 5 géneros',    'Lee libros de al menos 5 géneros distintos.',        'genre_variety', 5,    null, true, 'plata',  1),
      ('Escribir 10 reseñas',   'Escribe 10 reseñas de libros que hayas terminado.',  'reviews_count', 10,   null, true, 'oro',    1),
      ('Diario 7 días seguidos','Escribe una entrada de diario 7 días consecutivos.', 'streak_days',   7,    30,   true, 'bronce', 2)
    RETURNING id
  `;
  const [c1, c2, c3, c4, c5] = challengeRows.map((r) => r.id as string);
  console.log(`✓ challenges: ${challengeRows.length} filas`);

  // ── 9. user_challenges ────────────────────────────────────────────────────────
  const ucRows = await sql`
    INSERT INTO user_challenges (user_id, challenge_id, status, progress) VALUES
      (${u1}, ${c1}, 'active',  1),
      (${u1}, ${c5}, 'active',  3),
      (${u2}, ${c1}, 'active',  2),
      (${u2}, ${c3}, 'active',  2),
      (${u3}, ${c1}, 'active',  2),
      (${u3}, ${c4}, 'active',  5),
      (${u4}, ${c1}, 'active',  2),
      (${u4}, ${c5}, 'active',  1),
      (${u5}, ${c2}, 'active',  450),
      (${u5}, ${c1}, 'active',  1)
    RETURNING id
  `;
  console.log(`✓ user_challenges: ${ucRows.length} filas`);

  // ── 10. user_coins (inserción directa, sin trigger) ───────────────────────────
  const coinsRows = await sql`
    INSERT INTO user_coins (user_id, tier, quantity) VALUES
      (${u1}, 'bronce', 5),
      (${u1}, 'plata',  2),
      (${u2}, 'bronce', 3),
      (${u2}, 'plata',  1),
      (${u3}, 'bronce', 8),
      (${u3}, 'plata',  3),
      (${u3}, 'oro',    1),
      (${u4}, 'bronce', 6),
      (${u4}, 'plata',  2),
      (${u5}, 'bronce', 2)
    RETURNING user_id
  `;
  console.log(`✓ user_coins: ${coinsRows.length} filas`);

  // ── 11. clubs ─────────────────────────────────────────────────────────────────
  const clubRows = await sql`
    INSERT INTO clubs (name, description, is_public, creator_id) VALUES
      ('Club de Realismo Mágico', 'Para amantes de García Márquez, Allende y Borges. Lecturas mensuales del género.',          true, ${u1}),
      ('Narradoras de Cómics',    'Exploramos cómics y novelas gráficas de todo el mundo. Cada semana un nuevo título.',       true, ${u4})
    RETURNING id
  `;
  const [cl1, cl2] = clubRows.map((r) => r.id as string);
  console.log(`✓ clubs: ${clubRows.length} filas`);

  // ── 12. club_members ──────────────────────────────────────────────────────────
  const cmRows = await sql`
    INSERT INTO club_members (club_id, user_id, role) VALUES
      (${cl1}, ${u1}, 'admin'),
      (${cl1}, ${u2}, 'member'),
      (${cl1}, ${u3}, 'member'),
      (${cl2}, ${u4}, 'admin'),
      (${cl2}, ${u1}, 'member'),
      (${cl2}, ${u5}, 'member')
    RETURNING club_id
  `;
  console.log(`✓ club_members: ${cmRows.length} filas`);

  // ── 13. club_books ────────────────────────────────────────────────────────────
  const cbRows = await sql`
    INSERT INTO club_books (club_id, book_id, added_by, start_date, end_date, is_current) VALUES
      (${cl1}, ${b2}, ${u1}, '2026-11-01', '2026-11-30', true),
      (${cl2}, ${b8}, ${u4}, '2026-11-15', '2026-11-30', true)
    RETURNING id
  `;
  console.log(`✓ club_books: ${cbRows.length} filas`);

  // ── 14. posts ─────────────────────────────────────────────────────────────────
  const postRows = await sql`
    INSERT INTO posts (user_id, club_id, book_id, title, content, category) VALUES
      (${u1}, ${cl1}, ${b2}, '¿Qué os parece el inicio de La sombra del viento?',   'Acabo de empezar la lectura del mes. ¿Alguien más está en la parte del Cementerio de los Libros Olvidados?', 'preguntas'),
      (${u3}, ${cl1}, ${b2}, 'Reflexiones sobre el personaje de Julián Carax',       'Sin spoilers: creo que Julián es el personaje más trágico de la novela. ¿Estáis de acuerdo?', 'varios'),
      (${u4}, ${cl2}, ${b8}, 'Maus: más que un cómic, un documento histórico',       'Spiegelman logra algo imposible: hablar del Holocausto sin que resulte irrespetuoso. ¿Cómo lo habéis vivido?', 'varios'),
      (${u2}, null,   ${b5}, 'Recomendación: El nombre del viento',                  'Si os gustan las historias de magia y academias, este libro es imprescindible. El mundo más detallado que he leído.', 'recomendaciones'),
      (${u5}, null,   null,  'Busco recomendaciones de thriller nórdico',            'He terminado toda la saga Millennium y necesito algo nuevo. ¿Qué autores nórdicos me recomendáis?', 'preguntas')
    RETURNING id
  `;
  const [p1, p2, p3, p4, p5] = postRows.map((r) => r.id as string);
  console.log(`✓ posts: ${postRows.length} filas`);

  // ── 15. post_likes ────────────────────────────────────────────────────────────
  const plRows = await sql`
    INSERT INTO post_likes (post_id, user_id) VALUES
      (${p1}, ${u2}),
      (${p1}, ${u3}),
      (${p2}, ${u1}),
      (${p2}, ${u2}),
      (${p3}, ${u1}),
      (${p3}, ${u2}),
      (${p3}, ${u5}),
      (${p4}, ${u1}),
      (${p4}, ${u3}),
      (${p5}, ${u1}),
      (${p5}, ${u4})
    RETURNING post_id
  `;
  console.log(`✓ post_likes: ${plRows.length} filas`);

  // ── 16. comments ──────────────────────────────────────────────────────────────
  const commentRows = await sql`
    INSERT INTO comments (post_id, user_id, content) VALUES
      (${p1}, ${u3}, 'La escena del cementerio es preciosa, muy atmosférica.'),
      (${p1}, ${u2}, 'El libro te atrapa desde la primera página, ¡seguid leyendo!'),
      (${p2}, ${u2}, 'Julián es fascinante pero también muy difícil de querer.'),
      (${p3}, ${u1}, 'Lo que más me impresionó fue la relación padre-hijo que narra Spiegelman. Muy emotivo.'),
      (${p3}, ${u5}, 'Es una lectura obligatoria. Nunca olvidaré este cómic.'),
      (${p4}, ${u3}, 'El sistema de magia de Rothfuss es el más original que he encontrado en fantasía.'),
      (${p5}, ${u3}, 'Prueba con Jo Nesbø. La serie de Harry Hole es excelente.'),
      (${p5}, ${u4}, 'Camilla Läckberg también está muy bien, especialmente si te gustan los entornos costeros.')
    RETURNING id
  `;
  console.log(`✓ comments: ${commentRows.length} filas`);

  // ── 17. user_follows ──────────────────────────────────────────────────────────
  const ufRows = await sql`
    INSERT INTO user_follows (follower_id, following_id) VALUES
      (${u1}, ${u2}),
      (${u1}, ${u3}),
      (${u2}, ${u1}),
      (${u3}, ${u1}),
      (${u3}, ${u2}),
      (${u4}, ${u1}),
      (${u5}, ${u1}),
      (${u5}, ${u3})
    RETURNING follower_id
  `;
  console.log(`✓ user_follows: ${ufRows.length} filas`);

  console.log('\n✅ Seed completado.');
}

seed().catch((err: Error) => {
  console.error('❌ Error durante el seed:', err.message);
  process.exit(1);
});
