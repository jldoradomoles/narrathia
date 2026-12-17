-- Reto anual «Más libros leídos del año»: clasificación congelada al cierre (31-12 a las 12:00, hora de España)
-- y ganador de cada año. Se puede aplicar más de una vez.

-- Una fila por año cerrado; user_id nulo = nadie terminó ningún libro. celebrated_at: el ganador ya vio el confeti.
CREATE TABLE IF NOT EXISTS annual_reading_winners (
  year          SMALLINT    PRIMARY KEY,
  user_id       UUID        REFERENCES users(id) ON DELETE SET NULL,
  books_count   INTEGER     NOT NULL DEFAULT 0,
  closed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  celebrated_at TIMESTAMPTZ
);

-- Clasificación final de cada año cerrado.
CREATE TABLE IF NOT EXISTS annual_reading_results (
  year        SMALLINT NOT NULL,
  user_id     UUID     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position    INTEGER  NOT NULL,
  books_count INTEGER  NOT NULL,
  PRIMARY KEY (year, user_id)
);

CREATE INDEX IF NOT EXISTS annual_reading_results_position_idx ON annual_reading_results (year, position);
