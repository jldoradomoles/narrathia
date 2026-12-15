-- 003 — Forum: post categories and messages without a title.
-- Safe to apply more than once.

-- The forum filters posts by category: recomendaciones, preguntas or varios.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'varios';
ALTER TABLE posts DROP CONSTRAINT IF EXISTS posts_category_check;
ALTER TABLE posts ADD CONSTRAINT posts_category_check
  CHECK (category IN ('recomendaciones', 'preguntas', 'varios'));

-- A forum message is just its text: the title becomes optional.
ALTER TABLE posts ALTER COLUMN title DROP NOT NULL;

-- The global forum, newest first, with or without a category filter.
CREATE INDEX IF NOT EXISTS posts_global_idx ON posts (created_at DESC) WHERE club_id IS NULL;
CREATE INDEX IF NOT EXISTS posts_global_category_idx ON posts (category, created_at DESC) WHERE club_id IS NULL;
