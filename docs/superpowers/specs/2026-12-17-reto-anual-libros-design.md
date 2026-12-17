# Reto anual «Más libros leídos del año» — diseño

## Para qué

Un reto especial en «Para todos» en el que compiten todos los lectores sin apuntarse: una clasificación anual de libros terminados. Premia al lector del año y anima a todos a registrar sus lecturas.

## Qué verá el lector

- **Tarjeta** en «Para todos», la primera, sin barra de progreso: «Vas el n.º X con Y libros» (o «Aún no has terminado ningún libro este año») y el líder actual. Tras el cierre: «Reto cerrado · Ganador: @usuario (N libros)».
- **Ficha** (al tocar la tarjeta): clasificación del año, 20 primeros y el puesto del lector, con las mismas piezas visuales que Ranking (`Ranking.tsx`).
- **Ganador:** la primera vez que entra en la pestaña Retos tras el cierre, confeti/estrellas animados a pantalla completa y un mensaje «¡Has ganado el reto anual de más libros leídos de AAAA!» con un botón para cerrarlo. Solo una vez.

## Reglas

- Cuenta los `user_books` con `status = 'finished'` y `end_date` dentro del año natural.
- El año se cierra el **31 de diciembre a las 12:00, hora de España** (`Europe/Madrid`). Desde ese momento la clasificación queda congelada; lo que se registre después no cambia el resultado.
- Empate: gana quien llegó antes a esa cifra (menor fecha de fin de su último libro del año); si persiste, quien se registró antes en la app.
- Si nadie terminó ningún libro, no hay ganador ni confeti.
- Del 31 a las 12:00 al 1 de enero se ve el resultado final. Desde el 1 de enero empieza la cuenta del año nuevo.

## Approaches

- **A. Cierre perezoso (elegido).** La primera petición al tablero de retos después del corte cierra el año en una transacción idempotente (clave única por año): guarda la clasificación final y el ganador. Sin piezas nuevas; se prueba igual en Preview/`dev` que en producción. Contra: si nadie entra justo a las 12:00, el cierre ocurre algo después y lo registrado en ese hueco cuenta.
- **B. Tarea programada de Vercel a las 11:00 UTC.** Hora más exacta, pero en Hobby puede ejecutarse en cualquier minuto de esa hora, solo corre en Production (Neon `main`, sin Clerk) y necesita un secreto. Se podría añadir más adelante encima de A.
- **Descartado:** avisos dentro de la app (campana / lista de notificaciones) y notificaciones push: el usuario no los quiere ahora.

## Cómo se construye

- **Base de datos** (migración `007-annual-reading.sql` y `schema.sql`):
  - `annual_reading_results (year SMALLINT, user_id, position, books_count, PRIMARY KEY (year, user_id))`: la clasificación congelada.
  - `annual_reading_winners (year SMALLINT PRIMARY KEY, user_id, books_count, closed_at, celebrated_at)`: el ganador; `celebrated_at` se rellena cuando ha visto el confeti. Una fila por año cerrado (también sin ganador, con `user_id` nulo, para no volver a cerrar).
- **API** (`api/router.ts`, lógica pura en `api/_annualReading.ts`):
  - `GET /api/annual-ranking` → año en curso (según la hora de Madrid), si está cerrado, los 20 primeros, el lector y su puesto, y el ganador si lo hay. Antes, si ya pasó el corte y el año no está cerrado, lo cierra.
  - `GET /api/challenge-board` añade `annual` (resumen para la tarjeta) y `annualWin: { year, books } | null` (solo si el lector ganó y no ha celebrado); también dispara el cierre si toca.
  - `POST /api/annual-ranking/:year/celebrated` → marca `celebrated_at` (solo el ganador).
  - Sin `Cache-Control` (depende del usuario).
- **App:**
  - `useAnnualRanking()` en `src/api/challenges.ts` y la tarjeta especial dentro de `ChallengeBoard` (no es una fila de `challenges`).
  - Ficha `retos/anual` reutilizando las filas/podio de `Ranking.tsx`.
  - `Confetti` (`src/components/Confetti.tsx`) con `react-native-reanimated` (ya instalado, sin módulos nativos nuevos) y el mensaje de victoria, mostrados en la pantalla de Retos cuando llega `annualWin`; al cerrarlo llama a `celebrated` y `markDataChanged()`.
- Pruebas: cálculo de clasificación y desempate, momento del corte (antes/después de las 12:00 de Madrid, cambio de hora incluido), cierre idempotente, tarjeta y ficha, y que el confeti sale una vez.

## Lo que decide quien lo construya

- Textos exactos, diseño del confeti (colores de `Colors`, estrellas y papelitos) y su duración.
- Ilustración de la tarjeta (una de `CHALLENGE_IMAGES` o una corona `Crown`).
