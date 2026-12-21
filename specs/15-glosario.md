# 15 — Glosario de Narrathia

Vocabulario personal y acumulativo de cada lector, independiente de los libros leídos. Referencia visual: `references/glosario de narrathia.png`.

## Decisiones

- **Sin base de datos ni API propia:** las palabras se guardan solo en el móvil y se pierden al desinstalar la app. Un archivo por cuenta.
- **Significado desde la RAE:** la RAE no tiene API abierta. Se usa `rae-api.com`, un servicio no oficial con el contenido de su diccionario, llamado desde el móvil y sin clave (10 búsquedas por minuto y 100 al día por conexión). Alternativas descartadas: pasar por la API de Narrathia (todos los lectores compartirían un solo límite) y leer la web de la RAE (frágil).
- El lector elige una acepción, que rellena el formulario, y puede cambiar cualquier campo. Si la búsqueda falla, se escribe a mano.
- Una palabra mal escrita se corrige sola si la RAE da una única sugerencia o una que solo cambia en tildes; si hay varias, se muestran para elegir.
- En Expo web (solo desarrollo) las palabras se guardan en el navegador.
- El botón «···» solo borra, con confirmación. No se editan palabras guardadas.
- Las tarjetas no llevan adornos (espiga, pluma, reloj de arena) y la pantalla no tiene rueda de ajustes.

## Comportamiento

- Palabra y significado son obligatorios; categoría gramatical, ejemplo y sinónimos, opcionales.
- Lista alfabética, búsqueda por palabra, significado o sinónimo (sin mirar tildes ni mayúsculas) y filtro «Favoritas».
- No se puede guardar dos veces la misma palabra; las tildes sí distinguen («papa» y «papá»).
- Si el archivo guardado no se puede leer, se avisa y no se escribe encima.
