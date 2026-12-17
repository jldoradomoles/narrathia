-- 005 — Retos creados por los lectores (chip «Comunidad» de la pestaña Retos).
-- Se puede aplicar más de una vez.

-- Público nuevo: los retos de la comunidad.
ALTER TABLE challenges DROP CONSTRAINT IF EXISTS challenges_audience_check;
ALTER TABLE challenges ADD CONSTRAINT challenges_audience_check
  CHECK (audience IN ('todos', 'expertos', 'club', 'comunidad'));

-- Días, ambos incluidos, en que cuenta un reto creado por un lector (de 1 a 3 meses).
-- Nulos en los retos de Narrathia.
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS starts_on DATE;
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS ends_on DATE;

-- Para contar los retos que cada lector crea al mes (máximo uno).
CREATE INDEX IF NOT EXISTS challenges_created_by_idx ON challenges (created_by, created_at);
