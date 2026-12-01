# 05 — Diseño UI/UX

Fuente: skill `ui-ux-pro-max` (paleta "Bakery/Cafe", estilo "Flat Design", tipografía "Soft Rounded"),
ajustada a una app de gestión (no landing page) y verificada en contraste.

## Principios

1. **Mobile-first**: se diseña para 375 px y se amplía a tablet/escritorio.
2. **Los números mandan**: costo por unidad, costo del lote y margen siempre visibles y grandes.
3. **Una acción principal por pantalla** (ej. "Registrar compra" en un insumo).
4. **Rápido de cargar en el súper**: registrar un precio debe tomar < 30 s y pocos toques.
5. **Nunca solo color**: estados (margen bajo, costo incompleto) llevan ícono + texto.

## Marca: Saricakes Repostería

- Original: `doc/marca/saricakes-logo-original.jpeg` (1152×988, fondo blanco). No se publica.
- Recursos generados (canvas en Chrome headless):
  | Archivo | Uso |
  |---|---|
  | `public/marca/saricakes-logo.webp` | Logo completo, fondo exterior transparente, 640 px — pantalla de login |
  | `public/marca/saricakes-cupcake.webp` | Recorte circular del cupcake, 160 px — barra lateral (el logo completo no se lee en tamaño chico) |
  | `public/favicon.png` | Cupcake 64 px — pestaña del navegador |
  | `public/icons/*.png` | Íconos de la PWA (logo sobre crema): normales, "maskable" (Android) y `apple-touch-icon` (iOS) |
- Nombre visible: **Saricakes** (barra lateral, título de la pestaña, nombre al instalar la app).
- La paleta de la app (café caramelo + crema) armoniza con el café y crema del logo; no se cambió.

## Estilo

**Flat**, cálido y limpio: sin gradientes ni sombras pesadas, bordes suaves (radio 12 px),
transiciones de 150–200 ms, respeta `prefers-reduced-motion`.

## Paleta (tokens semánticos)

| Token | Hex | Uso |
|---|---|---|
| `primary` | `#92400E` | Botón principal, enlaces, navegación activa (café caramelo) |
| `primary-foreground` | `#FFFFFF` | Texto sobre primary (contraste ≈ 7:1) |
| `secondary` | `#B45309` | Acentos secundarios |
| `background` | `#FFFBEB` | Fondo general (crema suave; se aclaró el `#FEF3C7` sugerido para uso prolongado) |
| `foreground` | `#451A03` | Texto principal |
| `card` | `#FFFFFF` | Tarjetas, formularios |
| `muted` | `#F5F0E6` | Fondos de secciones, filas alternas |
| `muted-foreground` | `#6B5B4B` | Texto secundario (≥ 4.5:1 sobre blanco) |
| `border` | `#EADFCB` | Bordes y divisores |
| `success` | `#15803D` | Margen OK, precio bajó |
| `warning` | `#B45309` | Margen bajo objetivo, costo incompleto |
| `destructive` | `#DC2626` | Eliminar, errores |
| `ring` | `#92400E` | Foco de teclado (2 px, siempre visible) |

Modo oscuro: fuera de v1; los tokens quedan listos para agregarlo.

## Tipografía

| Rol | Fuente | Peso |
|---|---|---|
| Títulos | **Varela Round** | 400 (ya es gruesa) |
| Texto y UI | **Nunito Sans** | 400 texto · 600 etiquetas · 700 cifras destacadas |

- Base 16 px (evita el zoom automático de iOS en inputs), interlineado 1.5.
- Escala: 12 · 14 · 16 · 18 · 24 · 32.
- **Precios y cantidades con `tabular-nums`** para que las columnas queden alineadas.
- Formato chileno: `$1.190`, `$1,50/g`, `250 g`, fechas `01-12-2026` (`Intl` con locale `es-CL`).

## Componentes

- **shadcn/ui** (Radix + Tailwind): Button, Input, Select, Combobox, Dialog/Sheet, Table, Tabs, Badge, Toast.
- **Íconos**: Lucide (el set que trae shadcn), un solo estilo de trazo.
  - Insumos `Wheat` · Recetas `ChefHat` · Productos `Package` · Proveedores `Store` · Inicio `LayoutDashboard`.
- **Gráfico**: Recharts, línea de precio por unidad base en el tiempo; tooltip al tocar,
  tabla del histórico debajo como alternativa accesible. Con < 3 compras se muestra solo la tabla.

## Navegación

| Pantalla | Celular (< 1024 px) | Escritorio (≥ 1024 px) |
|---|---|---|
| Principal | **Barra inferior** de 5 ítems con ícono + texto: Inicio · Insumos · Recetas · Productos · Más | **Barra lateral** fija con los mismos ítems |
| Secundario | "Más" → Proveedores, Configuración, **Exportar a Excel**, Cerrar sesión | En la barra lateral, separados abajo |

Las listas de Insumos, Recetas y Productos tienen además un botón secundario (ícono `FileSpreadsheet` + texto
"Excel") para exportar solo esa lista.

Cada pantalla tiene URL propia (se puede volver atrás y recargar sin perder el lugar).

## Pantallas clave (wireframes móviles)

### Inicio
```
┌─────────────────────────────┐
│ Hola 👋 Pastelería          │
│ ┌─────────┐ ┌─────────┐     │
│ │ 3       │ │ 2       │     │
│ │ margen  │ │ costos  │     │
│ │ bajo ⚠  │ │ incompl.│     │
│ └─────────┘ └─────────┘     │
│ Últimos precios registrados │
│ Mantequilla 250g  $2.975 ↑8%│
│ Harina 1kg        $1.190 =  │
│ [ + Registrar compra ]      │
├─────────────────────────────┤
│ 🏠  🌾  👨‍🍳  📦  ⋯         │  ← barra inferior (íconos Lucide)
└─────────────────────────────┘
```

### Insumos (lista)
```
┌─────────────────────────────┐
│ Insumos              [ + ]  │
│ 🔍 Buscar…                  │
│ (Todos)(Ingred.)(Envases)(Deco)│ ← chips de categoría
│ ─────────────────────────── │
│ Harina sin polvos           │
│ $1,00/g · Líder · 28-11     │
│ ─────────────────────────── │
│ Caja kraft 6u               │
│ $350/u · Pack&Co · 20-11    │
│ ─────────────────────────── │
│ Vainilla        ⚠ sin precio│
└─────────────────────────────┘
```

### Detalle de insumo
```
┌─────────────────────────────┐
│ ← Mantequilla               │
│ Precio vigente              │
│ $11,90 / g   (último)       │
│ [ Registrar compra ]        │ ← acción principal
│ ── Evolución ──             │
│   ╱‾‾╲__╱‾                  │ ← gráfico de línea
│ ── Histórico ──             │
│ 28-11 250 g $2.975 Líder  ✓ │ ← ✓ = vigente / "Fijar"
│ 15-10 250 g $2.750 Jumbo    │
│ Usado en: Galleta navideña, │
│ Masa sablée (2)             │
└─────────────────────────────┘
```

### Registrar compra (hoja inferior en celular)
```
┌─────────────────────────────┐
│ Registrar compra — Harina   │
│ Cantidad [ 1    ] [ kg ▾ ]  │
│ Valor    [$ 1.190         ] │
│ [✓] Incluye IVA             │
│ Proveedor [ Líder       ▾ ] │
│ Fecha [ 01-12-2026 ]        │
│ = $1,19/g  (antes $1,10 ↑8%)│ ← cálculo en vivo
│ [ Cancelar ]  [ Guardar ]   │
└─────────────────────────────┘
```

### Detalle de receta
```
┌─────────────────────────────┐
│ ← Galleta navideña   [Editar]│
│ Rinde 24 unidades           │
│ ┌───────────────────────┐   │
│ │ $100 por unidad       │   │
│ │ Lote: $2.400          │   │
│ └───────────────────────┘   │
│ Componentes        % costo  │
│ Mantequilla 150 g  $1.500 62│
│ Harina      300 g    $300 13│
│ Glaseado ↳   80 g    $420 18│ ← sub-receta (enlace)
│ Huevo        1 u     $180  7│
│ Usada en: Caja 6 galletas   │
└─────────────────────────────┘
```

### Detalle de producto
```
┌─────────────────────────────┐
│ ← Caja 6 galletas    [Editar]│
│ Costo     $1.000            │
│ Precio    $3.000            │
│ Margen    67 %  ✓ objetivo 60%│
│ Sugerido  $2.500 (con 60 %) │
│ Componentes                 │
│ 6 u Galleta navideña   $600 │
│ 1 u Caja kraft         $350 │
│ 1 u Cinta               $50 │
└─────────────────────────────┘
```

## Reglas de UX a cumplir

- Áreas táctiles ≥ 44×44 px, separación ≥ 8 px.
- Inputs numéricos con `inputmode="decimal"` (teclado numérico en el celular).
- Etiqueta visible en cada campo; error debajo del campo, con causa y cómo corregir.
- Botón en estado "cargando" y deshabilitado mientras guarda; toast de confirmación (3–5 s).
- Confirmación antes de eliminar; si está en uso, ofrecer "Desactivar".
- Estados vacíos con explicación y botón ("Aún no tienes insumos — Agregar el primero").
- Skeletons mientras carga, sin saltos de layout.
- Login compatible con gestor de contraseñas (`autocomplete="username"` / `current-password`) y botón mostrar/ocultar clave.
- Probar en 375 px, 768 px, 1024 px y 1440 px.
