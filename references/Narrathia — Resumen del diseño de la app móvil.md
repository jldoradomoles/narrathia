# Narrathia — Resumen del diseño de la app móvil

Nov 30, 2026 · @Jose

Este documento recoge lo que muestra el lienzo de diseño «Narrathia App Móvil» en su estado actual: seis pantallas de móvil (390 × 844 px) para una app de lectura personal y social. Describe cada pantalla, el sistema visual común y las incoherencias que conviene resolver antes de seguir.

## Visión general

Narrathia es una app para lectoras y lectores que combina una biblioteca personal, seguimiento del progreso, un diario de lectura, descubrimiento de libros y un perfil con logros. El tono es cálido y literario: fondos rosados, acentos burdeos, detalles dorados y tipografía serif para los títulos.

| Pantalla | Título en el lienzo | Propósito |
| --- | --- | --- |
| Main | Bienvenida | Inicio con logo y acceso a las seis áreas principales |
| Biblioteca | Mi Biblioteca | Explorar la biblioteca por géneros y estado de lectura |
| DetalleLibro | Detalle de Libro | Ficha de un libro con progreso y acciones |
| Diario | Mi Diario | Estadísticas del mes y entradas del diario lector |
| Descubrir | Descubrir | Búsqueda, géneros populares y recomendaciones |
| Perfil | Mi Perfil | Identidad de la lectora, nivel, estadísticas y gustos |

Disposición en el lienzo: fila superior con Bienvenida, Mi Biblioteca y Detalle de Libro; fila inferior con Mi Diario, Descubrir y Mi Perfil.

## Sistema visual

**Tipografía**

- Playfair Display (serif) para títulos de pantalla, cabeceras de sección, cifras destacadas y títulos de libros en el perfil.
- Inter (sans) para el cuerpo, etiquetas, botones y navegación.

**Paleta**

| Uso | Color |
| --- | --- |
| Acento principal (botones, pestaña activa, títulos) | #891838 (burdeos) |
| Texto principal | #2A0F1E |
| Texto secundario | #8B6070 / #6B4050 |
| Fondo de pantallas interiores | #FAF2F6 |
| Fondo degradado (Inicio y Perfil) | #F8DEED → #F2CCDD → #EAC0D4 |
| Tarjetas | #FDFAF8 y blanco |
| Chips y fondos suaves | #FAE8F0 |
| Estrellas y detalles dorados | #C89010 |

**Componentes recurrentes**

- Tarjetas con esquinas de 14–18 px y sombra suave en tono burdeos.
- Botones circulares de 36–40 px para volver, notificaciones, filtros y acciones rápidas.
- Chips de filtro: el activo en burdeos relleno y el resto con borde rosado.
- Valoración con cinco estrellas doradas (rellenas o en contorno).
- Barra de navegación inferior fija de 76 px en la que la pestaña activa se resalta como una píldora burdeos con icono y texto.
- Iconos de trazo fino; portadas ilustradas con degradados e ilustraciones SVG sencillas.

## Pantallas

### 1. Bienvenida (Inicio)

- Fondo degradado rosado con ondas decorativas sobre la barra inferior.
- Barra superior con botón de Perfil a la izquierda y de Notificaciones a la derecha.
- Logo de Narrathia centrado.
- Cuadrícula de 2 × 3 accesos: Mi biblioteca, Retos de lectura, Mis logros, Club de lectura, Comunidad lectora y Diario lector.
- Navegación inferior con Inicio activo.

### 2. Mi biblioteca

- Cabecera con botón de volver, icono de libro y título.
- Buscador: «Buscar libro, autor o título...».
- Chips de filtro: Géneros (activo), Mis libros, En lectura, Leídos.
- Cuadrícula de géneros con ilustración propia: Aventuras, Novela histórica, Misterio y suspense, Ciencia ficción, Novela realista y Romántica, más Poesía a ancho completo.
- Navegación inferior con Mi biblioteca activo.

### 3. Detalle del libro

- Cabecera con volver, título «Detalle del libro» y botón para guardar en la biblioteca.
- Portada destacada: *La sombra del viento*, de Carlos Ruiz Zafón.
- Valoración de 4,0 con 1248 reseñas y etiqueta de género «Misterio».
- Sinopsis breve (Barcelona, 1945; el Cementerio de los Libros Olvidados).
- Tarjeta de progreso: 62 %, página 335 de 544, iniciado el 2 de noviembre.
- Acciones: botón principal «Continuar leyendo» y botón secundario para añadir una nota.
- Navegación inferior con Mi biblioteca activo.

### 4. Mi diario lector

- Cabecera con volver, icono de calendario, título y botón «+» para una nueva entrada.
- Resumen de noviembre de 2026 con flechas de mes anterior y siguiente: 3 libros leídos, 842 páginas leídas y 12 días seguidos.
- «Entradas recientes» con enlace «Ver todas»:
  - *La sombra del viento* (hace 2 h, 4 estrellas): comentario sobre la Barcelona de posguerra.
  - *Cien años de soledad* (ayer, 5 estrellas): libro terminado, elogio del realismo mágico.
  - *Ficciones*, de Borges (5 nov, sin valoración): comentario sobre sus laberintos.
- Navegación inferior con Inicio activo.

### 5. Descubrir

- Cabecera con icono de búsqueda, título y botón de filtros.
- Buscador grande: «¿Qué quieres leer hoy?», con icono de filtro.
- «Géneros populares»: Misterio (activo), Romántica, Sci-fi y Poesía, con enlace «Ver todos».
- «Destacados esta semana»: *La casa de los espíritus* (Isabel Allende, 5 estrellas), *El nombre del viento* (Patrick Rothfuss, 4) y *El alquimista* (Paulo Coelho, 4).
- «Novedades en cómics»: *Mafalda* (Quino, «Clásico») y *Maus* (Art Spiegelman, «Drama»).
- Navegación inferior con Retos activo.

### 6. Mi perfil

- Fondo degradado como en Inicio, con ondas sobre la navegación.
- Barra superior: volver, logo de Narrathia y botón «Editar perfil».
- Avatar ilustrado dentro de una corona de laurel dorada, con botón de edición.
- Nombre «Lourdes», usuario @LourdesLectora y cita de biografía: «Viajo, aprendo y siento a través de los libros».
- Nivel de lectora: Exploradora (2 de 3 estrellas).
- Estadísticas: 42 libros leídos y 20 por leer.
- «Mis gustos literarios»: Histórica, Fantasía, Misterio, Romántica, Ciencia ficción, Viajes, Naturaleza y Clásicos.
- «Mis libros inolvidables (para volver a leer)»: *Orgullo y prejuicio*, *El principito* y *Cien años de soledad*.
- Navegación inferior de seis pestañas con Perfil activo.

## Funcionalidades que se deducen del diseño

- Biblioteca personal organizada por géneros y por estado (mis libros, en lectura, leídos).
- Seguimiento del progreso de lectura por libro (porcentaje, página y fecha de inicio).
- Diario lector con entradas, valoraciones y estadísticas mensuales, incluida una racha de días seguidos.
- Descubrimiento mediante búsqueda, géneros populares, destacados semanales y novedades en cómics.
- Gamificación: retos de lectura, logros y nivel de lectora.
- Capa social: club de lectura, comunidad lectora y, en el perfil, Ranking y El Foro.
- Perfil con biografía, gustos literarios y libros favoritos para releer.

## Incoherencias y puntos abiertos

- **Navegación inferior distinta.** Cinco pantallas usan cinco pestañas (Inicio, Mi biblioteca, Retos, Comunidad, Perfil); Mi perfil usa seis (Inicio, Mi biblioteca, Retos, Ranking, El Foro, Perfil), con otro icono para Retos y sin Comunidad.
- **Pestaña activa equivocada.** En Descubrir se resalta Retos, en Mi diario se resalta Inicio y en Detalle del libro, Mi biblioteca. Hay que decidir a qué pestaña pertenecen Descubrir y Diario, o si Descubrir necesita su propia pestaña.
- **Descubrir no tiene acceso desde Inicio.** La cuadrícula de Inicio no incluye Descubrir; Mis logros, Retos de lectura y Club de lectura no tienen todavía pantalla diseñada.
- **Nombres que varían.** «Diario lector» en Inicio frente a «Mi diario lector» en su pantalla; «Comunidad lectora» frente a «Comunidad».
- **Detalles menores.** El icono de filtros de la cabecera de Descubrir tiene una línea sin longitud; solo la barra de estado de Inicio muestra el icono de wifi; el icono de Club de lectura es un calendario.
- **Tamaños de texto pequeños.** Varias etiquetas del perfil y de la navegación usan 8,5–9 px, por debajo de lo recomendable para la lectura en móvil.

## Próximos pasos sugeridos

1. Unificar la navegación inferior y fijar qué pestaña corresponde a cada pantalla.
2. Diseñar las pantallas que faltan: Retos de lectura, Mis logros, Club de lectura, Comunidad, Ranking y El Foro.
3. Revisar los nombres de las secciones para que coincidan entre la cuadrícula de Inicio, los títulos y la navegación.
4. Subir los textos más pequeños a un mínimo legible y revisar el contraste de los grises rosados.
