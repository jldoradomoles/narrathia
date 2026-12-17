-- 006 — Imágenes propias (subidas a Vercel Blob) en los mensajes del foro y los retos de la comunidad.
-- Los clubs ya tenían clubs.cover_url: ahora también admite la URL de una foto subida.
-- Se puede aplicar más de una vez.

-- Imagen opcional de un mensaje del foro o del muro de un club (POST /api/uploads, kind `post`).
ALTER TABLE posts ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Imagen opcional de un reto creado por un lector (kind `challenge`); se muestra en lugar de `art`.
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS image_url TEXT;
