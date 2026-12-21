# 16 — Seis retos e insignias

La pestaña Retos pasa a tener solo los seis retos de las capturas del usuario, sin retos creados por lectores, y Perfil enseña las insignias que dan. Sustituye lo que dice `12-retos-y-ranking.md` sobre chips, retos de la comunidad y lista de retos. Diseño aprobado el 2026-12-21.

## Decisiones

- **Cabecera:** los botones Retos (azul) y Ranking (granate) son los de Comunidad (`SectionSwitch`). La copa es `mis_logros.webp`. Los subtítulos de las dos secciones van en cursiva.
- **Ranking:** solo General y Mensual. «Mi grupo» desaparece de la app y de `GET /api/ranking`.
- **Una sola lista**, sin chips ni «Crear reto». Desaparecen `retos/nuevo`, el alta y el borrado en la API y «Retos de la comunidad» del panel de administración.
- **Los retos antiguos no se borran:** la migración `010` les quita `audience`. Borrarlos quitaría a los lectores las Narras ya ganadas, porque el ranking las suma desde `user_challenges`. Los nuevos son filas nuevas, con otro `slug`, para no cambiar el premio de lo ya completado.
- **Reto anual:** «El gran reto lector <año>». Las reglas no cambian.
- **Aportaciones válidas:** solo cuentan las reseñas con 20 caracteres de texto o más. Los textos iguales cuentan una vez al mes. El foro es el global: los muros de los clubs no cuentan.
- **Género que no suelas elegir:** ninguno de tus otros libros terminados en los 6 meses anteriores es de ese género. Los libros sin fecha no cuentan como recientes.
- **Ilustraciones:** las que ya tiene la app; las capturas no tienen calidad suficiente.

| Reto mensual (`slug`) | Tipo | Objetivo | Narras |
|---|---|---|---|
| Explorador de géneros (`mensual-explorador`) | `new_genre` | 1 | 2 bronce |
| Viaje a los clásicos (`mensual-clasicos`) | `genre_books` (`clasicos`) | 1 | 3 bronce |
| Crítico literario (`mensual-critico`) | `reviews_count` | 3 | 4 plata |
| Voz de Narrathia (`mensual-voz`) | `forum_posts` | 5 | 2 bronce |
| Mundo manga (`mensual-manga`) | `genre_books` (`manga`) | 1 | 2 bronce |

## Insignias

Tarjeta «Mis insignias» de Perfil: Gran lector (ganar el reto anual), Explorador (`mensual-explorador`) y Crítico (`mensual-critico`). No tienen tabla propia: `GET /api/badges?today=` cuenta las veces en `user_challenges` y `annual_reading_winners`. Antes calcula el tablero, así que un reto recién cumplido se registra aunque el lector no abra Retos. Las que faltan salen en gris; las repetidas, con «×N».

Límite que ya existía: un reto mensual se registra al abrir Retos o Perfil. Si el lector no abre ninguna de las dos antes de fin de mes, no se registra.

## Alternativas descartadas

- Borrar los retos antiguos: quita Narras y cambia el ranking.
- Guardar las insignias en una tabla: duplica lo que ya dicen `user_challenges` y `annual_reading_winners`.
- Añadirlas a `GET /api/users/me`: esa ruta se pide en muchas pantallas y no calcula los retos.
