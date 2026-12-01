# Portal Pastelería

Sistema web para gestionar los costos de una pastelería: materia prima con histórico de precios,
recetas (con sub-recetas) y productos de venta con costo y margen que se recalculan solos.

Proyecto académico. Documentación completa en [`doc/`](doc/README.md).

**En producción:** https://portal-pasteleria.saricakes.workers.dev (Cloudflare Workers, plan gratuito).

## Requisitos

- Node.js 20 o superior

## Puesta en marcha (local)

```bash
npm install
cp .dev.vars.example .dev.vars      # y edita usuario, contraseña y SESSION_SECRET
npm run db:migrate:local            # crea la base de datos local
npm run dev                         # http://localhost:5173
```

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Front + API + BD local con recarga automática |
| `npm run build` | Revisa tipos y genera la versión de producción en `dist/` |
| `npm run typecheck` | Solo revisa tipos |
| `npm test` | Pruebas unitarias de la lógica de negocio |
| `npm run test:api` | Pruebas de la API (con `npm run dev` corriendo) |
| `npm run db:generate` | Genera una migración SQL tras cambiar `src/worker/db/schema.ts` |
| `npm run db:migrate:local` | Aplica migraciones a la BD local |
| `npm run cf-typegen` | Regenera los tipos de Cloudflare tras cambiar `wrangler.jsonc` o `.dev.vars` |
| `npm run deploy` | Publica en Cloudflare (ver doc/02-arquitectura.md) |

## Stack

React + Vite + Tailwind/shadcn (front) · Hono en Cloudflare Workers (API) · Cloudflare D1 + Drizzle (BD).
