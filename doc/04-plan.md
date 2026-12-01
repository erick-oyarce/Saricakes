# 04 — Plan de desarrollo

Estado: ⬜ pendiente · 🟨 en curso · ✅ listo

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Requerimientos, arquitectura, modelo de datos y diseño UI (esta carpeta) | ✅ |
| 1 | Esqueleto del proyecto: Vite + React + Hono + D1 + Drizzle, login, layout responsive | ✅ 2026-12-01 |
| 2 | Materia prima: CRUD de insumos, proveedores, registro de compras, histórico y precio fijado | ⬜ |
| 3 | Recetas: CRUD, sub-recetas, conversión de unidades, cálculo de costo, detección de ciclos | ⬜ |
| 4 | Productos de venta: CRUD, costo, precio sugerido y margen | ⬜ |
| 5 | Configuración (IVA), gráfico de evolución de precios, **exportar a Excel** (todo y por lista), PWA | ⬜ |
| 6 | Despliegue en Cloudflare y prueba con datos reales | ⬜ |

## Fase 1 — detalle de lo entregado

- Proyecto Vite + React + Worker (Hono) en un solo despliegue; `npm run dev` levanta todo, incluida la BD D1 local.
- Esquema completo de BD (todas las tablas de 03-modelo-datos.md) + migración inicial + config por defecto (IVA 19 %).
- Login único con cookie de sesión de 30 días; rutas de la API protegidas.
- Layout responsive: barra inferior (celular) / barra lateral (escritorio), enlace "Saltar al contenido",
  foco al cambiar de pantalla, áreas táctiles ≥ 44 px.
- Pantallas: Login, Inicio (resumen con conteos), Insumos, Recetas, Productos, Proveedores,
  Configuración, Más, 404 — las de datos con estado vacío, a completar en fases 2–5.
- Verificado: `tsc -b` y `vite build` sin errores; login correcto/incorrecto, acceso sin sesión (401),
  logout y rutas SPA probados contra el servidor local.

## Ideas para v2
- Merma por ingrediente o receta.
- Costos indirectos (gas, luz, horas de trabajo por lote).
- Alertas de alza: productos cuyo costo subió más de X % desde la última revisión.
- Comparador de proveedores por insumo.
- Inventario / stock y ventas.

## Requisitos para avanzar
- Cuenta gratuita de Cloudflare (para la fase 6; las fases 1–5 se desarrollan en local).
- Node.js 20+ instalado en el equipo de desarrollo.
