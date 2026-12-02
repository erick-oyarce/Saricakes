# 06 — API

Todas las rutas cuelgan de `/api`. Salvo `/health` y `/auth/login`, exigen la cookie de sesión.
Respuestas JSON. Errores: `{ "error": "mensaje" }` y, en validaciones, además `{ "campos": { campo: mensaje } }`.

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos (validación zod compartida en `src/shared/validacion.ts`) |
| 401 | Sin sesión o sesión expirada |
| 404 | El recurso no existe |
| 409 | Conflicto: nombre duplicado, eliminar algo en uso, cambiar unidad base con compras |

## Sesión
| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | `{usuario, clave}` → cookie de sesión (30 días) |
| POST | `/auth/logout` | Borra la cookie |
| GET | `/auth/me` | Usuario actual |

## Generales
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Estado del servicio |
| GET | `/config` | `{ivaTasa, mostrarConIva}` |
| PUT | `/config` | `{ivaTasa (0–0,5), mostrarConIva}` → devuelve la config guardada |
| GET | `/export` | Todos los datos (insumos, compras, proveedores, medidas caseras, recetas y productos con detalle y costos) para armar el Excel en el navegador |
| GET | `/resumen` | Conteos, insumos sin precio y últimas 5 compras (pantalla Inicio) |

## Proveedores
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/proveedores` | Lista con cantidad de compras |
| POST | `/proveedores` | `{nombre, notas?}` — nombre único sin distinguir mayúsculas |
| PUT | `/proveedores/:id` | Editar |
| DELETE | `/proveedores/:id` | Eliminar; sus compras quedan sin proveedor |

## Insumos
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/insumos` | Lista con precio vigente y variación vs. compra anterior |
| GET | `/insumos/:id` | Detalle: compras (más reciente primero), equivalencias, dónde se usa |
| POST | `/insumos` | `{nombre, categoria, unidadBase, notas?}` |
| PUT | `/insumos/:id` | Editar. 409 si cambia la unidad base y ya tiene compras o usos |
| PATCH | `/insumos/:id/activo` | `{activo}` — activar/desactivar |
| PUT | `/insumos/:id/precio-fijado` | `{compraId \| null}` — fijar una compra o volver a "última compra" |
| PUT | `/insumos/:id/equivalencias` | `{equivalencias: [{unidad, cantidadBase}]}` — reemplaza todas (solo g/ml) |
| DELETE | `/insumos/:id` | 409 si se usa en recetas/productos; si no, borra también sus compras |
| POST | `/insumos/:id/compras` | Registrar compra (ver abajo) |

## Compras
| Método | Ruta | Descripción |
|---|---|---|
| PUT | `/compras/:id` | Editar compra |
| DELETE | `/compras/:id` | Eliminar. Si era la fijada, el insumo vuelve a usar la última compra |

Cuerpo de una compra:
```json
{
  "fecha": "2026-11-28",
  "cantidad": 1,
  "unidad": "kg",
  "valor": 1190,
  "incluyeIva": true,
  "proveedorId": 3,
  "proveedorNuevo": null,
  "notas": "oferta"
}
```
- `unidad` debe ser compatible con la unidad base del insumo (`kg`/`g`, `l`/`ml`/`cc`, `unidad`).
- `proveedorNuevo` crea el proveedor al vuelo (o reutiliza uno con el mismo nombre). No se puede enviar junto a `proveedorId`.
- La fecha no puede ser futura. El valor es un entero en CLP.

## Recetas
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/recetas` | Lista con costo del lote, costo por unidad de rendimiento, `incompleto` y `faltantes` |
| GET | `/recetas/:id` | Detalle: componentes con costo y problema, insumos faltantes, preparación, dónde se usa |
| POST | `/recetas` | Crear (ver cuerpo abajo) |
| PUT | `/recetas/:id` | Editar; reemplaza todos los componentes en una transacción. 409 si cambia la unidad de rendimiento y otra receta/producto la usa |
| PATCH | `/recetas/:id/activo` | `{activo}` |
| DELETE | `/recetas/:id` | 409 si se usa en otras recetas o productos |

Cuerpo de una receta:
```json
{
  "nombre": "Galleta navideña",
  "rendimientoCantidad": 24,
  "rendimientoUnidad": "unidad",
  "preparacion": "…",
  "componentes": [
    { "tipo": "insumo", "refId": 1, "cantidad": 2.5, "unidad": "taza" },
    { "tipo": "receta", "refId": 3, "cantidad": 80, "unidad": "g" }
  ]
}
```
Validaciones (400 con `campos["componentes.N.campo"]`): el componente existe; la unidad es compatible con la
unidad base del insumo (o una medida casera definida) o con la unidad de rendimiento de la sub-receta; sin
componentes repetidos; una receta no puede usarse a sí misma ni formar ciclos (A usa B y B usa A).

## Productos
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/productos` | Lista con costo, `incompleto` y `analisis` (precio neto, ganancia, margen, sugerido, estado) |
| GET | `/productos/:id` | Detalle con componentes e insumos faltantes |
| POST | `/productos` | Crear (ver cuerpo abajo) |
| PUT | `/productos/:id` | Editar; reemplaza componentes en una transacción |
| PATCH | `/productos/:id/activo` | `{activo}` |
| DELETE | `/productos/:id` | Eliminar (nada depende de un producto) |

Cuerpo de un producto:
```json
{
  "nombre": "Caja 6 galletas navideñas",
  "descripcion": "…",
  "precioVenta": 3990,
  "precioVentaIncluyeIva": true,
  "margenObjetivo": 0.6,
  "componentes": [
    { "tipo": "receta", "refId": 2, "cantidad": 6, "unidad": "unidad" },
    { "tipo": "insumo", "refId": 5, "cantidad": 1, "unidad": "unidad" }
  ]
}
```
`precioVenta` y `margenObjetivo` son opcionales (`null`). `margenObjetivo` entre 0 y 0,95.

Análisis de precio (`analizarPrecio` en `src/shared/precios.ts`), todo **sin IVA**:
- `precioVentaNeto = incluyeIva ? precio / (1 + IVA) : precio`
- `ganancia = precioVentaNeto − costo`, `margenReal = ganancia / precioVentaNeto`
- `precioSugeridoNeto = costo / (1 − margenObjetivo)` (el front lo muestra redondeado hacia arriba a $10)
- `estado`: `ok` (margen ≥ objetivo), `bajo`, `perdida` (ganancia < 0), `sin-precio`, `sin-objetivo`.

`/resumen` incluye `productosMargenBajo` (activos en estado `bajo` o `perdida`) para la alerta de Inicio.

## Stock y producción (M8)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/insumos` · `/insumos/:id` | Incluyen `stock`, `stockMinimo`, `estadoStock` (`ok`/`bajo`/`agotado`/`sin-minimo`), `stockControlado`; el detalle trae `movimientos` |
| POST/PUT | `/insumos` · `/insumos/:id` | Aceptan `stockMinimo` (unidad base, opcional) |
| POST | `/insumos/:id/ajuste` | `{modo: "conteo"\|"merma", cantidad, fecha, notas?}` (cantidad en unidad base) |
| DELETE | `/insumos/:id/movimientos/:movId` | Deshacer un conteo o merma (409 si viene de una compra o producción) |
| GET | `/produccion` | Últimas 50 producciones con lo que descontaron |
| POST | `/produccion/simular` | `{productoId, cantidad}` → vista previa (consumo por insumo, stock antes/después, estado) sin guardar |
| POST | `/produccion` | `{productoId, cantidad, fecha, notas?}` → registra y descuenta; responde con la simulación para avisar stock bajo |
| DELETE | `/produccion/:id` | Deshacer (borra la producción y sus movimientos) |

Las compras crean su movimiento al registrarse (`POST /insumos/:id/compras`), lo actualizan al editarse y lo
borran al eliminarse. `/resumen` incluye `insumosStockBajo` (activos con mínimo y stock bajo él o agotado).
`/export` incluye `movimientos` y `producciones`.

## Códigos de barras (M9)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/codigos/:codigo` | `{codigo, insumo, producto, sinServicio}`: insumo asociado o, si es nuevo, datos de Open Food Facts (`nombre`, `marca`, `envase`, `imagen`). 400 si el dígito verificador no cuadra |
| POST | `/insumos/:id/codigos` | `{codigo, descripcion?}` → asocia (201; 200 si ya estaba; 409 si pertenece a otro insumo) |
| DELETE | `/insumos/:id/codigos/:codigo` | Quita el código |

`GET /insumos/:id` incluye `codigos`. La consulta a Open Food Facts la hace el Worker
(`world.openfoodfacts.org/api/v2/product/:codigo`, timeout 6 s, User-Agent genérico sin datos personales);
si falla, responde `sinServicio: true` y el flujo sigue a mano.

## Costos
`src/shared/costos.ts` (compartido): `crearCalculadora` calcula recursivamente con memoización y detección de
ciclos. Un componente sin precio no detiene el cálculo: suma lo conocido y marca `incompleto`, propagando los
insumos faltantes hacia arriba (sub-receta → receta → producto). El editor del front usa la misma calculadora
para mostrar el costo en vivo.

## Precio vigente
Calculado en `src/worker/servicios/precios.ts` con funciones de ventana de SQLite:
compra fijada si existe; si no, la más reciente (`fecha` desc, luego `creado_en` desc).
Los precios se devuelven **netos por unidad base** (`precioBaseNeto`); el front aplica el IVA para mostrar.
