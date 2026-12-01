# Portal Pastelería — Documentación

Propuesta de sistema web para gestionar los costos de una pastelería pequeña:
materia prima con histórico de precios, recetas (con sub-recetas) y productos de venta
cuyo costo se recalcula automáticamente cuando cambia el precio de un insumo.

## Índice

| Documento | Contenido |
|---|---|
| [01-requerimientos.md](01-requerimientos.md) | Qué debe hacer el sistema, reglas de negocio y decisiones tomadas con el cliente |
| [02-arquitectura.md](02-arquitectura.md) | Stack tecnológico, hosting gratuito, autenticación, despliegue |
| [03-modelo-datos.md](03-modelo-datos.md) | Tablas, relaciones y fórmulas de cálculo de costos |
| [04-plan.md](04-plan.md) | Fases de desarrollo y estado |
| [05-diseno-ui.md](05-diseno-ui.md) | Sistema visual (colores, tipografía), navegación y wireframes |
| [06-api.md](06-api.md) | Endpoints de la API, errores y reglas de cada operación |

## Glosario

- **Materia prima / insumo**: todo lo que se compra. Incluye ingredientes, envases/embalajes y decoraciones.
- **Compra / registro de precio**: una entrada del histórico de precios de un insumo (fecha, cantidad, valor, proveedor).
- **Unidad base**: unidad en la que el sistema normaliza cada insumo para calcular (`g`, `ml` o `unidad`).
- **Receta**: preparación que rinde una cantidad (ej. 24 galletas, 500 g de glaseado). Puede usar insumos y otras recetas.
- **Sub-receta**: receta usada como ingrediente de otra receta o producto (ej. glaseado real).
- **Producto de venta**: lo que se vende (ej. "Caja 6 galletas navideñas"): unidades de recetas + envases + decoración.
