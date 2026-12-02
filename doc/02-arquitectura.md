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
| Excel | **write-excel-file** | Genera `.xlsx` con varias hojas, formato moneda/fecha/% y encabezado fijo, **en el navegador** (ver Exportación). Se eligió sobre ExcelJS por estar mantenida y tener una sola dependencia (fflate). |
| Celular | **PWA** (manifest + service worker propio) | Se puede "instalar" en la pantalla de inicio del teléfono y abre como app, sin tiendas. |

> Los límites del plan gratuito se verificarán al momento de implementar.

## Estructura del repositorio

```
/
├── doc/                      # esta documentación
├── index.html                # entrada del front
├── public/                   # estáticos: favicon, íconos PWA, manifest, sw.js, _headers
├── src/
│   ├── worker/               # API (Hono) — corre en Cloudflare Workers
│   │   ├── index.ts          # app, /config, /resumen y montaje de rutas
│   │   ├── auth.ts           # login + cookie de sesión
│   │   ├── routes/           # insumos+compras, proveedores, recetas, productos, exportar
│   │   ├── servicios/        # precios vigentes (SQL) y contexto de costos
│   │   ├── nombres.ts        # unicidad de nombres (sin distinguir mayúsculas, con tildes/ñ)
│   │   └── db/schema.ts      # esquema Drizzle
│   ├── shared/               # front + API: unidades, validación (zod), costos, precios, tipos
│   └── web/                  # front React
│       ├── components/ui/    # componentes shadcn/ui (ajustados a 44 px táctiles)
│       ├── components/       # layout, formularios, componentes de recetas/productos, gráfico
│       ├── lib/              # cliente API, consultas, formato, calculadora, exportar a Excel
│       └── pages/            # una página por pantalla (carga diferida)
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
- **Protección contra fuerza bruta** (tabla `intento_login`):
  - 5 intentos fallidos en 15 min desde una IP → esa IP queda bloqueada 15 min (`429` + `Retry-After`),
    incluso con la clave correcta. Tras cada fallo se avisa cuántos intentos quedan.
  - 100 fallos en 15 min en total (por si se rotan IPs) → bloqueo general. Es alto a propósito: un límite
    global bajo permitiría a un atacante bloquear al usuario real.
  - Un ingreso correcto limpia los fallos de esa IP; los registros de más de 1 día se borran solos.
  - La IP sale de `cf-connecting-ip`, que pone Cloudflare (no falsificable en producción; en local es "local").
  - **En producción usar una contraseña larga (12+ caracteres)**: es la defensa principal.

## Pruebas

| Comando | Qué prueba | Requiere |
|---|---|---|
| `npm test` | 60 pruebas unitarias de la lógica de negocio (`tests/unit`): unidades, IVA, precios, margen, costos con sub-recetas/ciclos/faltantes, comparación de proveedores, validaciones y formatos chilenos | nada |
| `npm run test:api` | 29 pruebas de integración (`tests/api`): flujo insumos → recetas → productos, propagación de alzas, exportación, stock/producción y bloqueo del login. Crean sus datos con prefijo `TEST ` y los borran | `npm run dev` corriendo |

> En Windows usar PowerShell/cmd (terminal por defecto de VS Code). En Git Bash, entrar con `cd "C:/Users/…"`
> (si se entra con `cd /c/…`, Node ve la ruta con `c:` minúscula y vitest falla al cargar).

## Cálculo de costos

- Se calcula **al vuelo** en el servidor (no se guardan costos), por eso siempre reflejan el precio vigente.
- Con el volumen esperado (decenas de recetas), el cálculo es instantáneo.
- Detalle de fórmulas en [03-modelo-datos.md](03-modelo-datos.md).

## Despliegue

- Requiere una **cuenta gratuita de Cloudflare** y `npx wrangler login` (sesión guardada en
  `%APPDATA%\xdg.config\.wrangler`).
- Local: `npm run dev` (Wrangler emula Worker + D1 localmente).
- Producción: `npm run deploy` (compila, aplica migraciones pendientes a D1 y publica el Worker).
- **URL actual**: https://portal-pasteleria.saricakes.workers.dev
  (`<nombre del Worker>.<subdominio de la cuenta>.workers.dev`). El subdominio de la cuenta (`saricakes`) se
  cambia solo desde el panel: Workers & Pages › Account details › Subdomain (lápiz); ni Wrangler 4 ni la API
  pública permiten cambiarlo una vez creado. El cambio tarda ~2 min en propagarse y la URL anterior deja de
  funcionar. El nombre del Worker (`name` en `wrangler.jsonc`) sí se cambia con un nuevo deploy.

### Límites del plan gratuito (y qué pasa al superarlos)

| Recurso | Límite diario | Al superarlo |
|---|---|---|
| Requests al Worker (`/api/*`) | 100.000 | Error de Cloudflare hasta las 00:00 UTC; sin cobro ni pérdida de datos |
| Archivos estáticos (pantallas, logo, íconos) | Ilimitados | — |
| D1: filas leídas / escritas | 5 M / 100.000 | Las consultas fallan hasta las 00:00 UTC |
| D1: almacenamiento | 5 GB en total | No se puede escribir más |
| Observability (logs) | 200.000 eventos | Se dejan de registrar logs ese día; la app sigue |

Uso estimado con 1–2 personas: < 1.000 requests/día (~1 % del límite).

### Primer despliegue (2026-12-01)

1. `npx wrangler d1 create pasteleria` → ID en `wrangler.jsonc` (región ENAM, asignada por Cloudflare).
2. `npx wrangler d1 migrations apply pasteleria --remote` → 12 tablas + config (IVA 19 %). BD **vacía**.
3. `npm run build` + `npx wrangler deploy`.
4. Secrets: `SESSION_SECRET` (aleatorio, enviado por tubería sin mostrarse), `AUTH_USER` y `AUTH_PASSWORD`
   (los ingresa el usuario con `npx wrangler secret put …`).

**Lecciones**
- Cambiar `database_id` cambia el archivo de la BD **local** de Miniflare (`.wrangler/state/v3/d1/…`, nombre
  derivado del ID): la base local "se vacía". Se recuperó copiando el archivo anterior al nombre nuevo
  (queda un respaldo `*.respaldo-2026-12-01`).
- Mientras faltaban los secrets, `TextEncoder` convertía `undefined` en `""` y un login con usuario y clave
  vacíos entraba. Corregido: sin secrets el login responde `503` y usuario/clave vacíos se rechazan siempre.
  Se rotó `SESSION_SECRET` para invalidar sesiones emitidas en ese intervalo.
- Cloudflare propaga una versión nueva en segundos, no al instante: tras un deploy algunas requests aún
  llegan a la versión anterior.

## Disponibilidad

- El plan gratuito de Workers + D1 **no tiene vencimiento ni pausa por inactividad**: la app responde
  siempre, aunque pase meses sin uso.
- Riesgo principal: superar los límites diarios gratuitos (100.000 requests/día) — inalcanzable con 1–2 usuarios.
  Si se superan, la app deja de responder hasta el día siguiente; **no se pierden datos**.

## Exportación a Excel

- `GET /api/export` devuelve todos los datos en JSON (incluye costos calculados).
- El **navegador** arma el `.xlsx` con write-excel-file y lo descarga.
  Motivo: el plan gratuito de Workers limita el CPU por request (~10 ms); generar el Excel en el
  servidor podría excederlo. En el navegador no hay ese límite.
- La librería se carga solo al presionar "Exportar" (import dinámico, ~20 kB comprimido), para no hacer más lenta la app.

## PWA (instalable en el celular)

- `public/manifest.webmanifest`: nombre, colores, íconos (192/512, normales y "maskable" para Android) y accesos
  directos a Insumos, Recetas y Productos. `apple-touch-icon` para iOS. Íconos generados desde el SVG del logo.
- `public/sw.js` (service worker propio, sin plugin): guarda la app para abrirla rápido.
  **No es modo offline**: las rutas `/api` siempre van a la red para no mostrar costos desactualizados.
  Assets con hash → primero caché; navegación → primero red, con la app guardada como respaldo si no hay conexión.
- Solo se registra en producción (en desarrollo interferiría con la recarga de Vite).
- `public/_headers`: `sw.js` y el manifest sin caché (para que las actualizaciones lleguen), assets con caché de
  1 año (`immutable`) y cabeceras de seguridad (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`).
- Verificado con Chrome sobre el build de producción: service worker activo y **sin errores de instalabilidad**.

## Rendimiento

- Cada pantalla se carga bajo demanda (`React.lazy`): carga inicial ~118 kB comprimido (antes ~188 kB).
- Recharts (gráfico, ~121 kB comprimido) y write-excel-file (~20 kB) se descargan solo cuando se usan.

## Seguridad de dependencias

- **`ws` < 8.23** (alerta alta GHSA-37g9-w4hg-h9qr, agotamiento de memoria por WebSocket) venía dentro de
  Wrangler/Miniflare 4.170.0 (la última al 2026-12-02), solo para el servidor local. Se fuerza la versión
  corregida con `"overrides": { "ws": "^8.23.0" }` en `package.json`; quitarlo cuando Cloudflare la actualice.
- `npm audit` reporta 4 alertas moderadas de **esbuild antiguo dentro de drizzle-kit** (herramienta de desarrollo
  para generar migraciones). No llega a producción ni levanta servidor; el "arreglo" automático bajaría drizzle-kit
  a una versión de 2023, así que se deja hasta que drizzle-kit actualice.

## Respaldos

- **Exportar a Excel** (respaldo manual del usuario, legible y portable).
- D1 Time Travel: restaurar la BD a cualquier punto de los últimos 7 días (plan gratis).
