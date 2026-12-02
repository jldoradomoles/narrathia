# SPEC 01 — Configuración de base de datos (Neon) y backend (Vercel)

**Estado:** Implementado  
**Fecha:** 2026-12-02  
**Depende de:** —  
**Objetivo:** Configurar la infraestructura de backend de Narrathia: base de datos PostgreSQL en Neon, proyecto serverless en Vercel y cliente Drizzle ORM para conectar ambos desde la app.

---

## Alcance

### Dentro de esta spec

- Crear proyecto en Neon con dos bases de datos: `narrathia-dev` y `narrathia-prod`.
- Aplicar `db/schema.sql` en ambas bases de datos.
- Crear proyecto en Vercel y conectarlo al repositorio.
- Configurar variables de entorno en Vercel (dev y prod) y en `.env.local` para desarrollo.
- Instalar y configurar Drizzle ORM como cliente de base de datos.
- Escribir un script `db/verify.ts` que confirma que la conexión y las tablas existen.

### Fuera de esta spec

- Configuración de Clerk (autenticación) → spec separada.
- Endpoints de la API → specs separadas por dominio.
- Row Level Security en Neon.
- CI/CD más allá del despliegue automático de Vercel.

---

## Modelo de datos

No se introducen estructuras nuevas. El schema completo ya existe en `db/schema.sql` y se aplica tal cual.

---

## Plan de implementación

### 1. Crear las bases de datos en Neon

- Acceder a [neon.tech](https://neon.tech) y crear un proyecto llamado `narrathia`.
- Dentro del proyecto crear dos branches: `main` (producción) y `dev` (desarrollo). Neon trata los branches como bases de datos independientes.
- Copiar las cadenas de conexión de cada branch.

### 2. Aplicar el schema

- Desde el SQL Editor de Neon (o con `psql`), ejecutar `db/schema.sql` en el branch `dev`.
- Verificar que las tablas se han creado: `\dt` debe listar todas las tablas del schema.
- Repetir en el branch `main`.

### 3. Crear el proyecto en Vercel

- Desde [vercel.com](https://vercel.com), importar el repositorio de Narrathia.
- En la configuración del proyecto, establecer el directorio raíz en `/` (raíz del repo).
- Vercel detectará automáticamente el proyecto como Node.js.

### 4. Configurar variables de entorno

Variables necesarias en Vercel (añadir para los entornos Preview/Development y Production por separado):

| Variable       | Entorno               | Valor                                    |
| -------------- | --------------------- | ---------------------------------------- |
| `DATABASE_URL` | Development / Preview | Cadena de conexión branch `dev` de Neon  |
| `DATABASE_URL` | Production            | Cadena de conexión branch `main` de Neon |

En el repositorio, crear `.env.local` (ya ignorado por `.gitignore`):

```
DATABASE_URL=<cadena de conexión branch dev>
```

### 5. Instalar Drizzle ORM

```bash
npx expo install drizzle-orm @neondatabase/serverless
npm install --save-dev drizzle-kit
```

Crear `src/db/client.ts`:

```ts
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle(sql);
```

Crear `drizzle.config.ts` en la raíz:

```ts
import type { Config } from "drizzle-kit";

export default {
  schema: "./src/db/schema/*",
  out: "./db/migrations",
  driver: "pg",
  dbCredentials: {
    connectionString: process.env.DATABASE_URL!,
  },
} satisfies Config;
```

> Nota: Drizzle se usa solo como cliente de queries. El schema de la base de datos se gestiona con `db/schema.sql`, no con migraciones de Drizzle.

### 6. Escribir el script de verificación

Crear `db/verify.ts`:

```ts
import { neon } from "@neondatabase/serverless";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);

async function verify() {
  await sql`SELECT 1`;
  console.log("✓ Conexión a Neon correcta");

  const tables = await sql`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename;
  `;
  console.log(`✓ Tablas encontradas (${tables.length}):`);
  tables.forEach((t) => console.log(`  - ${t.tablename}`));
}

verify().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

Ejecutar con:

```bash
npx tsx db/verify.ts
```

---

## Criterios de aceptación

- [ ] Existen dos branches en el proyecto Neon: `main` y `dev`.
- [ ] `db/schema.sql` está aplicado en ambos branches sin errores.
- [ ] El proyecto existe en Vercel y está conectado al repositorio.
- [ ] `DATABASE_URL` está configurada en Vercel para los entornos Development/Preview y Production.
- [ ] `.env.local` existe en local y no está en git.
- [ ] `drizzle-orm` y `@neondatabase/serverless` están en `package.json`.
- [ ] `src/db/client.ts` exporta `db` sin errores de TypeScript (`npx tsc --noEmit`).
- [ ] `npx tsx db/verify.ts` conecta, imprime "✓ Conexión a Neon correcta" y lista las tablas del schema.
- [ ] La lista de tablas incluye al menos: `users`, `books`, `genres`, `user_books`, `reviews`, `diary_entries`, `challenges`, `user_challenges`, `user_coins`, `clubs`, `posts`, `comments`, `user_follows`.

---

## Decisiones tomadas

| Decisión                             | Alternativa descartada       | Motivo                                                                                  |
| ------------------------------------ | ---------------------------- | --------------------------------------------------------------------------------------- |
| Drizzle ORM                          | Prisma, SQL directo          | Más ligero para serverless; buena integración con Neon; typesafe sin overhead de Prisma |
| Aplicar `db/schema.sql` directamente | Reescribir schema en Drizzle | El schema ya está completo y revisado; Drizzle se usa solo para queries                 |
| Dos branches en Neon (dev / prod)    | Un solo entorno para MVP     | Evitar que pruebas de desarrollo contaminen datos de producción desde el primer día     |
| Clerk en spec separada               | Todo en una spec             | Clerk tiene suficiente complejidad propia (webhooks, middleware, sesiones)              |

---

## Riesgos

- **`@neondatabase/serverless` requiere WebSockets en entornos serverless** de Vercel. Si aparecen errores de conexión en las funciones desplegadas, añadir `{ webSocketConstructor: ws }` al cliente.
- **Las columnas generadas (`icon` en narras)** requieren PostgreSQL 12+. Neon usa PostgreSQL 16, no es un problema.
- **`dotenv` no está disponible en la app Expo** (solo en scripts de Node). `db/verify.ts` es un script standalone, no forma parte del bundle de la app.
