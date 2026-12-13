# Grassly · Web de administración

Aplicación Next.js para la página pública de Grassly, la gestión de locales deportivos y la superadministración de la plataforma.

## Documentación técnica

Abre [el portal de documentación web](docs/index.html) en un navegador. Incluye la instalación, arquitectura, módulos, permisos, integraciones y operación. Las guías de la app móvil y Supabase están previstas como siguientes etapas.

El portal es estático y no requiere instalar dependencias adicionales. Las indicaciones para mantenerlo están en [docs/README.md](docs/README.md).

## Inicio rápido

1. Instala las dependencias con `npm ci`.
2. Copia `.env.example` a `.env.local` y completa las variables para un ambiente adecuado.
3. Ejecuta `npm run dev` y visita `http://localhost:3000`.

Para revisar una entrega utiliza `npm run lint`, `npm test` y `npm run build`. Los accesos, servicios y valores concretos dependen del ambiente configurado; no incluyas secretos en el repositorio.
