# 03 — Modelo de datos

Base de datos: SQLite (Cloudflare D1). Montos en CLP como enteros; precios por unidad base como `REAL`.

## Diagrama

```
proveedor 1───* compra *───1 insumo 1───* equivalencia
                              │  ▲
                              │  └── precio_fijado_compra_id (opcional → compra)
                              │
         receta_item *────────┤ (tipo = insumo)
            │                 │
receta 1───*┘                 │
   ▲  (tipo = receta, sub-receta)
   │
producto_item *───1 producto
   (tipo = receta | insumo)
```

## Tablas

### `insumo`
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| nombre | TEXT | único |
| categoria | TEXT | `ingrediente` \| `envase` \| `decoracion` \| `otro` |
| unidad_base | TEXT | `g` \| `ml` \| `unidad` |
| precio_fijado_compra_id | INTEGER NULL | FK → compra. Si es NULL se usa la última compra |
| notas | TEXT NULL | |
| activo | INTEGER | 1/0 |
| creado_en / actualizado_en | TEXT | ISO 8601 |

### `equivalencia` (medidas caseras por insumo)
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| insumo_id | INTEGER | FK → insumo |
| unidad | TEXT | `taza` \| `cucharada` \| `cucharadita` |
| cantidad_base | REAL | ej. 1 taza de harina = 120 (g) |

Único por (`insumo_id`, `unidad`).

### `proveedor`
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| nombre | TEXT | único |
| notas | TEXT NULL | |

### `compra` (histórico de precios)
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| insumo_id | INTEGER | FK → insumo |
| proveedor_id | INTEGER NULL | FK → proveedor |
| fecha | TEXT | `YYYY-MM-DD` |
| cantidad | REAL | en la unidad de compra (ej. 1) |
| unidad | TEXT | unidad de compra (ej. `kg`) |
| cantidad_base | REAL | convertida a unidad base (ej. 1000) — se guarda para consultas |
| valor | INTEGER | CLP pagados |
| incluye_iva | INTEGER | 1/0 |
| notas | TEXT NULL | |
| creado_en | TEXT | desempata compras del mismo día |

"Última compra" = mayor `fecha`, luego mayor `creado_en`.

### `receta`
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| nombre | TEXT | único |
| rendimiento_cantidad | REAL | ej. 24 |
| rendimiento_unidad | TEXT | `unidad` \| `g` \| `ml` |
| preparacion | TEXT NULL | pasos / notas |
| activo | INTEGER | |

### `receta_item`
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| receta_id | INTEGER | FK → receta (la que contiene) |
| insumo_id | INTEGER NULL | uno de los dos |
| sub_receta_id | INTEGER NULL | uno de los dos (FK → receta) |
| cantidad | REAL | |
| unidad | TEXT | |
| orden | INTEGER | para mostrar |

CHECK: exactamente uno de `insumo_id` / `sub_receta_id` no nulo.

### `producto`
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| nombre | TEXT | único |
| descripcion | TEXT NULL | |
| precio_venta | INTEGER NULL | CLP |
| precio_venta_incluye_iva | INTEGER | 1/0 |
| margen_objetivo | REAL NULL | 0–1 (ej. 0.6) |
| activo | INTEGER | |

### `producto_item`
Igual a `receta_item` pero con `producto_id`, `insumo_id` / `receta_id`.

### Stock (M8)

`insumo.stock_minimo` REAL NULL — aviso cuando el stock baje de esto (unidad base). NULL = sin aviso.

#### `produccion`
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| producto_id | INTEGER NULL | FK → producto (SET NULL si se elimina el producto) |
| producto_nombre | TEXT | copia del nombre, para el historial |
| cantidad | REAL | unidades del producto (> 0) |
| fecha | TEXT | `YYYY-MM-DD` |
| notas | TEXT NULL | |

#### `movimiento_stock`
| Campo | Tipo | Notas |
|---|---|---|
| id | INTEGER PK | |
| insumo_id | INTEGER | FK → insumo (cascade) |
| tipo | TEXT | `compra` \| `produccion` \| `conteo` \| `merma` |
| cantidad | REAL | unidad base; positivo entra, negativo sale |
| fecha | TEXT | |
| compra_id | INTEGER NULL UNIQUE | FK → compra (cascade): borrar la compra borra su entrada |
| produccion_id | INTEGER NULL | FK → produccion (cascade): deshacer la producción devuelve el stock |
| notas | TEXT NULL | |

**Stock de un insumo** = `SUM(cantidad)` de sus movimientos. Un *conteo* guarda la diferencia
(`real − stock actual`) para que el stock quede en lo contado.

**Consumo de una producción** (`despiezar` en `src/shared/stock.ts`): para `N` unidades de un producto,
cada insumo directo consume `N × cantidad`; cada receta consume `N × cantidad / rendimiento` de cada uno
de sus componentes, recursivamente.

### `intento_login`
Intentos de login fallidos (ip, creado_en) para el bloqueo por fuerza bruta.

### `config`
Pares clave/valor: `iva_tasa` (0.19), `mostrar_con_iva` (1/0).

## Fórmulas

Sea `IVA` la tasa configurada.

**Precio neto por unidad base de una compra**
```
neto_compra   = incluye_iva ? valor / (1 + IVA) : valor
precio_base   = neto_compra / cantidad_base          -- ej. $1.500/1000 g = $1,5 por g (bruto)
```
Internamente todo se calcula **neto** y al mostrar se multiplica por (1 + IVA) si la preferencia es "con IVA".

**Precio vigente de un insumo**
```
compra_vigente = precio_fijado_compra_id ?? última compra
```

**Conversión de una cantidad a unidad base**
```
kg→g ×1000 · L→ml ×1000 · cc→ml ×1 · g/ml/unidad ×1
taza|cucharada|cucharadita → equivalencia.cantidad_base del insumo
```

**Costo de una receta** (recursivo)
```
costo_lote(R) = Σ costo_item
  item insumo:     cantidad_base(item) × precio_base(insumo)
  item sub-receta: cantidad(item) en unidad de rendimiento de S × costo_unitario(S)
costo_unitario(R) = costo_lote(R) / rendimiento_cantidad(R)
```
Para sub-recetas, la unidad del ítem debe ser compatible con el rendimiento de la sub-receta
(ej. usar `50 g` de un glaseado que rinde `500 g`; o `kg` convertido a `g`).

**Costo de un producto**
```
costo(P) = Σ items (insumos y recetas, igual que arriba)
precio_sugerido = costo / (1 − margen_objetivo)
margen_real     = (precio_venta_neto − costo) / precio_venta_neto
```

**Validaciones**
- Al guardar una receta, se recorre el grafo de sub-recetas para impedir ciclos.
- Si algún insumo (directo o indirecto) no tiene compra, el costo se marca **incompleto** y se lista el faltante.

## Ejemplo

- Harina: compra `1 kg` a `$1.190` con IVA → neto $1.000 → $1,00/g neto.
- Mantequilla: `250 g` a `$2.975` con IVA → neto $2.500 → $10,00/g.
- Receta "Galleta navideña", rinde 24 unidad: 300 g harina ($300) + 150 g mantequilla ($1.500) + … = lote $2.400 neto → **$100 por galleta**.
- Producto "Caja 6 galletas": 6 × $100 + caja $350 + cinta $50 = **$1.000 neto** ($1.190 con IVA).
- Si la mantequilla sube, la receta, la caja y cualquier otro producto que la use se actualizan solos.
