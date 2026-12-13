# Documentación técnica de Grassly

Abre `docs/index.html` en un navegador después de clonar el repositorio. El portal es estático, no requiere instalar dependencias ni iniciar la aplicación. Las guías de [web](index.html), [app móvil](mobile.html) y [Supabase](supabase.html) están incluidas en esta carpeta y sus enlaces funcionan sin clonar otros repositorios. En la guía web, la búsqueda filtra los nombres de las secciones del menú; el contenido completo también puede buscarse con la búsqueda del navegador. Las dos integraciones de Mercado Pago se detallan en la guía web.

## Mantener esta guía

- Edita `index.html` para cambiar el contenido, `styles.css` para el diseño y `app.js` para el filtro del menú. Mantén los identificadores de las secciones para no romper enlaces.
- Al cambiar un flujo, compara la documentación con el código y las funciones efectivas del ambiente correspondiente. Anota la fecha y la revisión consultada en la página.
- Incluye ejemplos ficticios y nombres de variables, nunca credenciales, datos personales ni valores de secretos.
- Las fuentes de las guías móvil y Supabase están respectivamente en `docs/documentacion-tecnica.html` y `supabase/documentacion-tecnica.html` del repositorio móvil. Las copias `mobile.html` y `supabase.html` de esta carpeta son para distribución conjunta: no las edites directamente.
- Después de actualizar una fuente en el repositorio móvil, ejecuta `node docs/sync-guides.mjs` desde la raíz de la web. Por defecto busca `app-reservas-canchas` como carpeta hermana; si está en otra ubicación, usa `node docs/sync-guides.mjs --mobile-root RUTA`. Revisa y comparte tanto los cambios de la fuente en el repositorio móvil como las copias actualizadas en el repositorio web. Con `--check` se detectan diferencias sin escribir archivos; requiere tener disponibles las fuentes.
- Una guía es una instantánea de la revisión indicada: no des por verificado el estado remoto actual solo a partir de estos archivos.
- Antes de publicar el portal, revisa el contenido y configura acceso restringido en el servicio de alojamiento. Estos archivos no tienen autenticación propia y no están publicados por sí solos.

Revisión inicial: 12 de diciembre de 2026, código web `7e42ce1` y estado local examinado. Las rutas del repositorio se muestran como referencia desde su raíz.
