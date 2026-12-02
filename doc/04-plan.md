# 04 — Plan de desarrollo

Estado: ⬜ pendiente · 🟨 en curso · ✅ listo

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Requerimientos, arquitectura, modelo de datos y diseño UI (esta carpeta) | ✅ |
| 1 | Esqueleto del proyecto: Vite + React + Hono + D1 + Drizzle, login, layout responsive | ✅ 2026-12-01 |
| 2 | Materia prima: CRUD de insumos, proveedores, registro de compras, histórico y precio fijado | ✅ 2026-12-01 |
| 3 | Recetas: CRUD, sub-recetas, conversión de unidades, cálculo de costo, detección de ciclos | ✅ 2026-12-01 |
| 4 | Productos de venta: CRUD, costo, precio sugerido y margen | ✅ 2026-12-01 |
| 5 | Configuración (IVA), gráfico de evolución de precios, **exportar a Excel** (todo y por lista), PWA | ✅ 2026-12-01 |
| 6 | Despliegue en Cloudflare y prueba con datos reales | ✅ 2026-12-01 — https://portal-pasteleria.saricakes.workers.dev (falta cargar datos reales) |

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

## Fase 2 — detalle de lo entregado

- **API** (ver [06-api.md](06-api.md)): proveedores, insumos, compras, precio fijado, medidas caseras, config y resumen.
  Validación con zod compartida entre front y API; nombres únicos sin distinguir mayúsculas.
- **Insumos**: lista con búsqueda (ignora tildes), filtro por categoría y "mostrar desactivados"; los filtros
  quedan en la URL. Cada fila muestra precio por unidad base, variación vs. compra anterior, proveedor y fecha,
  o aviso "Sin precio registrado".
- **Detalle de insumo**: precio vigente, botón principal "Registrar compra", histórico con acciones
  (fijar precio, editar, eliminar), medidas caseras, "Usado en", activar/desactivar y eliminar con confirmación.
- **Registrar compra**: hoja inferior en celular / lateral en escritorio; precarga unidad, IVA y proveedor de la
  última compra; calcula en vivo el precio por unidad base y la variación; permite crear el proveedor al vuelo.
- **Proveedores**: lista con cantidad de compras, crear/editar/eliminar.
- **Inicio**: aviso de insumos sin precio y últimos 5 precios registrados con su variación.
- **Verificado**: API probada con curl (casos OK y de error); UI revisada con capturas de Chrome headless en
  390 px y 1280 px (lista, detalle, registro de compra con cálculo en vivo, validaciones, 404).
- **Corregido en el camino**: las clases `dark:` de shadcn se aplicaban con el modo oscuro del sistema operativo
  (`@custom-variant dark` en `index.css`); ID inválido en la URL dejaba la pantalla cargando.

## Fase 3 — detalle de lo entregado

- **Cálculo de costos** compartido front/API (`src/shared/costos.ts`): recursivo, con sub-recetas, medidas
  caseras, detección de ciclos y costo "incompleto" que se propaga indicando qué insumo falta.
- **API de recetas** (ver [06-api.md](06-api.md)) con validación por componente y guardado atómico.
- **Lista de recetas**: costo por unidad de rendimiento, costo del lote y aviso de costo incompleto.
- **Detalle**: costo por unidad y del lote, aviso con enlaces a los insumos sin precio, componentes con
  costo y % de participación (barra de fondo), preparación, "usada en"; editar, duplicar, desactivar, eliminar.
- **Editor** (nueva / editar / duplicar): selector de insumos y recetas con búsqueda, cantidad + unidad por
  línea (incluye taza/cucharada si el insumo las tiene), **costo en vivo** por línea y total fijo abajo,
  aviso al cerrar la pestaña con cambios sin guardar.
- **Verificado**: 23 pruebas de API (cálculo exacto vs. cálculo a mano, sub-recetas, alza de precio
  recalcula la receta, propagación de insumo sin precio, ciclos, auto-referencia, unidades incompatibles,
  duplicados, eliminación en uso) y capturas en 390 px y 1280 px.
- **Corregido en el camino**: la unicidad de nombres usaba `lower()` de SQLite, que no convierte letras con
  tilde ni Ñ ("AZÚCAR" ≠ "azúcar"); ahora se compara en JS (`src/worker/nombres.ts`) para insumos,
  proveedores y recetas, y las listas se ordenan con reglas del español.

## Fase 4 — detalle de lo entregado

- **Análisis de precio** compartido (`analizarPrecio`): precio sin IVA, ganancia, margen real sobre el precio,
  precio sugerido para el margen objetivo y estado (OK / bajo / pérdida / sin precio / sin objetivo).
- **API de productos** (ver [06-api.md](06-api.md)); reutiliza la calculadora y validación de componentes de recetas.
- **Lista**: margen real destacado con color + ícono + texto, filtros "Margen bajo o pérdida (N)", "Sin precio",
  "Desactivados".
- **Detalle**: panel "Precio y margen" (costo con y sin IVA, precio con y sin IVA, ganancia, margen vs. objetivo),
  precio sugerido redondeado a $10 con botón "Usar este precio" (solo si el precio actual está bajo el sugerido),
  aviso de costo incompleto y componentes con % del costo. Editar, duplicar, desactivar, eliminar.
- **Editor**: mismo editor de componentes que recetas, precio de venta (con/sin IVA) y margen objetivo
  (60 % por defecto); el panel de precio y margen se recalcula en vivo.
- **Inicio**: alerta de productos con margen bajo el objetivo o con pérdida.
- **Verificado**: 21 pruebas de API (costo, IVA, margen, sugerido, los 5 estados, validaciones, dependencias,
  recalculo en cadena insumo → receta → producto) + regresión de las 23 de recetas; capturas en 390 y 1280 px.
- **Ajustes en el camino**: la lista de componentes y el aviso de costo incompleto pasaron a componentes
  compartidos (`ListaComponentes`); `$50,00/u` → `$50/u` cuando el precio unitario es entero.
- **Nota de desarrollo**: el vigilante de archivos de Vite en Windows puede perder una edición si se guardan varias
  en ráfaga y servir una versión vieja (síntoma: error "X is not defined" que `tsc` no muestra). Solución:
  volver a guardar el archivo o reiniciar `npm run dev`.

## Fase 5 — detalle de lo entregado

- **Configuración**: tasa de IVA editable y opción "mostrar costos con IVA / sin IVA" (`PUT /api/config`).
  Al cambiar el IVA se recalculan todos los costos (los netos dependen de la tasa).
- **Gráfico de evolución** del precio por unidad base en el detalle del insumo (desde 2 compras), según la
  skill dataviz: línea de 2 px, marcadores con anillo, cursor + tooltip, valor rotulado al final, color
  validado con su script; el histórico de compras funciona como tabla alternativa accesible.
- **Exportar a Excel**: "Exportar todo" (Configuración y menú Más) con 9 hojas — Insumos, Compras, Proveedores,
  Medidas caseras, Recetas, Componentes de recetas, Productos, Componentes de productos, Configuración —,
  montos neto y con IVA, formatos de moneda/fecha/% y encabezado fijo. Botón "Excel" en las listas de
  insumos, recetas y productos (exporta lo que se ve, con filtros aplicados).
- **PWA**: instalable (manifest, íconos, service worker propio, cabeceras de caché y seguridad).
- **Rendimiento**: pantallas con carga diferida; carga inicial 118 kB comprimido (antes 188 kB).
- **Verificado**: API de config y export; regresión de recetas (23) y productos (21); build de producción
  probado con `vite preview` + Chrome headless: service worker activo, 0 errores de instalabilidad, descarga
  real de los dos Excel y lectura de su contenido (hojas, encabezados, formatos, UTF-8).

## Cierre de v1 (antes de publicar)

- **Dónde conviene comprar** (requerimiento M1 que faltaba): en el detalle del insumo, último precio de cada
  proveedor ordenado del más barato al más caro, con "Más barato" y "+X % más caro"; en el histórico, marca
  "Precio más bajo" en la compra más barata. Lógica en `src/shared/compras.ts`.
- **Login protegido contra fuerza bruta** (ver 02-arquitectura.md › Autenticación). Migración `0002_intentos_login`.
- **Pruebas automáticas en el repo**: `npm test` (54 unitarias) y `npm run test:api` (18 de integración).

## Stock de insumos (M8) — 2026-12-01

- Compras suman, **Producción** (por producto) descuenta abriendo recetas y sub-recetas, conteo y merma
  ajustan; todo se puede deshacer. Migración `0003_stock`.
- "Avisar cuando queden menos de…" por insumo (con unidad) → aviso en **Inicio** y filtro "Poco stock".
- Pantalla **Producción** (menú Más / barra lateral, y accesos en Inicio y en cada producto) con vista
  previa en vivo de lo que se descuenta y cómo queda cada insumo.
- Detalle de insumo: stock, estado, "Contar stock", "Registrar merma" y movimientos.
- Excel: columnas de stock en Insumos y hojas "Movimientos de stock" y "Producciones".
- Pruebas: +6 unitarias (despiece, estados) y +11 de API (ciclo completo) → 60 unitarias y 29 de API.

## Escáner de códigos de barras (M9) — 2026-12-02

- Lectura con la cámara: `BarcodeDetector` nativo (Chrome Android) y **ZXing** (`@zxing/browser`) como respaldo
  para iPhone/Safari, cargado solo si hace falta (~443 kB, no afecta la carga inicial). Ingreso manual siempre
  disponible. Lógica en `src/web/lib/escaner.ts`.
- Flujos: código conocido → "Registrar compra"; código nuevo → Open Food Facts → crear insumo o asociar a uno
  existente → "Registrar compra" con el envase precargado. Sección "Códigos de barras" en el detalle del insumo.
- Tabla `codigo_barras` (migración `0004_codigos_barras`), hoja "Códigos de barras" en el Excel.
- Pruebas: +9 unitarias (dígito verificador, interpretación del envase) y +8 de API (incluye consulta real a
  Open Food Facts) → 69 unitarias y 38 de API.

### Pendiente técnico
- ~~`npm audit`: 4 alertas altas en `ws` (Wrangler/Miniflare)~~ → resuelto con `"overrides": { "ws": "^8.23.0" }`
  en `package.json` (2026-12-02). Quitar el override cuando Wrangler/Miniflare traigan `ws` ≥ 8.23 por sí solos.
- ~~Bundle de 615 kB~~ → resuelto en fase 5 (carga diferida).
- Si al instalar una dependencia nueva el `npm run dev` muestra pantalla en blanco ("Outdated Optimize Dep"),
  reiniciar el servidor (`npm run dev -- --force`).

## Ideas para v2
- Merma por ingrediente o receta.
- Costos indirectos (gas, luz, horas de trabajo por lote).
- Alertas de alza: productos cuyo costo subió más de X % desde la última revisión.
- Comparador de proveedores por insumo.
- Inventario / stock y ventas.

## Requisitos para avanzar
- Cuenta gratuita de Cloudflare (para la fase 6; las fases 1–5 se desarrollan en local).
- Node.js 20+ instalado en el equipo de desarrollo.
