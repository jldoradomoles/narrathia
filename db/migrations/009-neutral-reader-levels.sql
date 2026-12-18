-- Nombres de nivel de lector que valen para todo el mundo: la app no sabe el género de cada lector.
-- Cada nivel se identifica por su número de libros (min_books), así que se puede aplicar más de una vez.
-- Se conservan los id, así que users.level_id no cambia.

UPDATE reader_levels SET slug = 'aprendiz', name = 'Aprendiz'
  WHERE min_books = 0;
UPDATE reader_levels SET slug = 'raton-de-biblioteca', name = 'Ratón de biblioteca'
  WHERE min_books = 5;
UPDATE reader_levels SET slug = 'mente-curiosa', name = 'Mente curiosa'
  WHERE min_books = 15;
UPDATE reader_levels SET slug = 'alma-aventurera', name = 'Alma aventurera'
  WHERE min_books = 30;
UPDATE reader_levels SET slug = 'trotamundos', name = 'Trotamundos'
  WHERE min_books = 50;
UPDATE reader_levels SET slug = 'cuentacuentos', name = 'Cuentacuentos'
  WHERE min_books = 75;
UPDATE reader_levels SET slug = 'guia', name = 'Guía'
  WHERE min_books = 100;
UPDATE reader_levels SET slug = 'prodigio', name = 'Prodigio'
  WHERE min_books = 150;
UPDATE reader_levels SET slug = 'leyenda', name = 'Leyenda'
  WHERE min_books = 200;
