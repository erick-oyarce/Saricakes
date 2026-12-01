# 02 — Arquitectura

## Requisitos que guían la elección

- Proyecto **académico** (no comercial): cualquier plan gratuito "hobby" es válido.
- Hosting **gratuito** para front, back y base de datos, sin que la app "se duerma" ni se borren
  datos aunque pase semanas sin uso (ej. entre la entrega y la evaluación).
- 1–2 usuarios, volumen de datos muy bajo.
- Un solo repositorio y un solo despliegue, fácil de mantener y de mostrar.

## Opciones evaluadas

| Opción | Evaluación |
|---|---|
| Vercel Hobby + Supabase | Válido para uso académico, pero Supabase free **pausa el proyecto** tras ~7 días sin actividad (hay que reactivarlo a mano antes de una demo). Dos servicios que configurar. |
| Vercel Hobby + Neon | **Alternativa válida.** Neon no se pausa de forma permanente (solo "despierta" en ~1 s). Dos servicios que configurar. |
| Render free | El servicio se duerme a los 15 min (arranque lento de ~1 min) y la Postgres gratuita **expira a los 30 días**. Descartado. |
| Railway / Fly.io | Sin plan gratuito permanente. Descartado. |
| **Cloudflare Workers + D1** | ✅ **Elegido.** Front, API y BD en **un solo servicio y un solo despliegue**, sin "sueño", sin expiración, BD incluida. |

## Stack elegido

| Capa | Tecnología | Motivo |
|---|---|---|
| Hosting | **Cloudflare Workers** (con *static assets*) | Sirve el front y la API desde el mismo despliegue. Gratis: 100.000 requests/día. |
| Base de datos | **Cloudflare D1** (SQLite) | Gratis: 5 GB, sobra para este uso. Incluye *Time Travel* (restaurar a un punto anterior, 7 días en plan gratis). |
| API | **Hono** (TypeScript) | Framework liviano hecho para Workers. |
| ORM / migraciones | **Drizzle ORM** + drizzle-kit | Tipado de extremo a extremo, migraciones versionadas en el repo. |
| Front | **React + Vite** (SPA, TypeScript) | Simple y estándar. |
| UI | **Tailwind CSS** + componentes **shadcn/ui** | Diseño limpio y responsive (mobile-first) sin mucho esfuerzo. |
| Datos en el front | **TanStack Query** | Caché y refresco de datos tras cada cambio. |
| Gráficos | **Recharts** | Evolución de precios de un insumo. |
| Excel | **ExcelJS** | Genera `.xlsx` con varias hojas, formato moneda y filtros. Se ejecuta **en el navegador** (ver Exportación). |
| Celular | **PWA** (vite-plugin-pwa) | Se puede "instalar" en la pantalla de inicio del teléfono y abre como app, sin tiendas. |

> Los límites del plan gratuito se verificarán al momento de implementar.

## Estructura del repositorio

```
/
├── doc/                      # esta documentación
├── index.html                # entrada del front
├── public/                   # archivos estáticos (favicon)
├── src/
│   ├── worker/               # API (Hono) — corre en Cloudflare Workers
│   │   ├── index.ts          # rutas /api/*
│   │   ├── auth.ts           # login + cookie de sesión
│   │   ├── costing.ts        # (fase 3) cálculo de costos recursivo
│   │   └── db/schema.ts      # esquema Drizzle
│   ├── shared/               # conversión de unidades y constantes (front + API)
│   └── web/                  # front React
│       ├── components/ui/    # componentes shadcn/ui (ajustados a 44 px táctiles)
│       ├── components/layout # barra lateral / barra inferior
│       ├── lib/              # cliente API, sesión, utilidades
│       └── pages/            # una página por pantalla
├── migrations/               # SQL generado por drizzle-kit (+ datos iniciales)
├── wrangler.jsonc            # configuración de Cloudflare (Worker, assets, D1)
├── vite.config.ts
└── drizzle.config.ts
```

## Versiones (al iniciar el proyecto, 2026-12-01)

Vite 8 · React 19 · React Router 8 (modo declarativo) · TypeScript 7 · Tailwind 4 · Hono 4 ·
Drizzle ORM 0.45 · Wrangler 4 · @cloudflare/vite-plugin 1.70.

> Nota: npm 11 bloquea por defecto los scripts de instalación (`esbuild`, `workerd`); no son
> necesarios porque los binarios llegan como dependencias opcionales por plataforma.

## Autenticación

- Usuario y contraseña definidos como **secrets** de Cloudflare (`AUTH_USER`, `AUTH_PASSWORD`),
  no escritos en el código. Los secrets se guardan cifrados en Cloudflare; la comparación se hace en
  tiempo constante. (No se usa hash de la clave: el plan gratuito limita el CPU por request y un
  hash lento como PBKDF2 podría excederlo.)
- `SESSION_SECRET`: clave para firmar la sesión.
- En local se definen en `.dev.vars` (ignorado por git; ver `.dev.vars.example`).
- `POST /api/auth/login` valida y entrega una **cookie de sesión** con un JWT HS256
  (HttpOnly, Secure en HTTPS, SameSite=Strict) de **30 días**, para no pedir login seguido en el celular.
- `POST /api/auth/logout` borra la cookie. `GET /api/auth/me` devuelve la sesión actual.
- Todas las rutas `/api/*` exigen la cookie, excepto `/api/health` y `/api/auth/login`.

## Cálculo de costos

- Se calcula **al vuelo** en el servidor (no se guardan costos), por eso siempre reflejan el precio vigente.
- Con el volumen esperado (decenas de recetas), el cálculo es instantáneo.
- Detalle de fórmulas en [03-modelo-datos.md](03-modelo-datos.md).

## Despliegue

- Requiere una **cuenta gratuita de Cloudflare**.
- Local: `npm run dev` (Wrangler emula Worker + D1 localmente).
- Producción: `npm run deploy` (aplica migraciones a D1 y publica el Worker).
- URL gratuita del tipo `https://pasteleria.<cuenta>.workers.dev`; se puede usar dominio propio después.

## Disponibilidad

- El plan gratuito de Workers + D1 **no tiene vencimiento ni pausa por inactividad**: la app responde
  siempre, aunque pase meses sin uso.
- Riesgo principal: superar los límites diarios gratuitos (100.000 requests/día) — inalcanzable con 1–2 usuarios.
  Si se superan, la app deja de responder hasta el día siguiente; **no se pierden datos**.

## Exportación a Excel

- `GET /api/export` devuelve todos los datos en JSON (incluye costos calculados).
- El **navegador** arma el `.xlsx` con ExcelJS y lo descarga.
  Motivo: el plan gratuito de Workers limita el CPU por request (~10 ms); generar el Excel en el
  servidor podría excederlo. En el navegador no hay ese límite.
- ExcelJS se carga solo al presionar "Exportar" (import dinámico), para no hacer más lenta la app.

## Respaldos

- **Exportar a Excel** (respaldo manual del usuario, legible y portable).
- D1 Time Travel: restaurar la BD a cualquier punto de los últimos 7 días (plan gratis).
