# Editar club: nombre, descripción y emblema

Fecha: 2026-12-15 · Estado: aprobado

## Intención

Que el creador de un club pueda cambiar su nombre, su descripción y su logo después de crearlo, para que cada club tenga su propia identidad.

## Alcance

- Editar nombre, descripción y emblema desde la ficha del club.
- Elegir emblema también al crear el club.
- El emblema se ve en la ficha y en las tarjetas de «Mis clubs» y «Descubrir clubs».
- **Fuera de alcance:** subir fotos desde el móvil (se hará más adelante, junto con los perfiles), borrar clubs, nombrar administradores.

## Emblemas

- Son las 8 ilustraciones de géneros que ya trae la app (`GENRE_ART` en `src/lib/genreArt.ts`, imágenes de `assets/images/tastes/`), cada una con su color de fondo: `novela-historica`, `fantasia`, `misterio`, `romantica`, `ciencia-ficcion`, `viajes`, `naturaleza`, `clasicos`.
- Se guardan en `clubs.cover_url` como `preset:<clave>`. Sin emblema (`null`), el club sigue mostrando el icono de personas.
- La API solo acepta `null` o `preset:<clave conocida>` (lista en `api/_clubEmblems.ts`; una prueba comprueba que coincide con la de la app).

## Lo que verá la persona

- En la ficha del club, quien sea administrador (el creador lo es) ve un botón «Editar club» junto a «Salir del club».
- `comunidad/club/[id]/editar`: el formulario de «Nuevo club» con los datos rellenos y, encima, la cuadrícula de emblemas («Sin emblema» y los 8), con el elegido marcado. «Guardar cambios» está desactivado si el nombre queda vacío o no hay cambios. Al guardar vuelve a la ficha, que muestra los datos nuevos.
- «Nuevo club» añade la misma cuadrícula (por defecto, sin emblema).

## API

- `PATCH /api/clubs/:id` (creador o administrador, como ya está): valida igual que la creación (nombre recortado de 1 a 80 caracteres, descripción de hasta 500 y vacía = `null`, emblema válido) y responde con la ficha completa, igual que `GET /api/clubs/:id`.
- `POST /api/clubs` acepta `coverUrl` con la misma validación.

## Approaches

1. **Galería de emblemas incluidos en la app (elegida).** Sin almacenamiento ni moderación, y reutiliza ilustraciones existentes.
2. **Foto subida desde el móvil.** Pospuesta: necesita almacenamiento (Vercel Blob), límites y moderación; se hará junto con los avatares de perfil.

## Decisiones del constructor

- Los emblemas reutilizan las ilustraciones de géneros en lugar de dibujos nuevos.
- Puede editar cualquier administrador del club (la API ya lo permitía; hoy solo el creador lo es).
- La ficha del club vuelve a pedir sus datos al recuperar el foco (`useRefreshOnFocus`), para mostrar los cambios al volver de editar.
