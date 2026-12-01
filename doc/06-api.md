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

## Precio vigente
Calculado en `src/worker/servicios/precios.ts` con funciones de ventana de SQLite:
compra fijada si existe; si no, la más reciente (`fecha` desc, luego `creado_en` desc).
Los precios se devuelven **netos por unidad base** (`precioBaseNeto`); el front aplica el IVA para mostrar.
