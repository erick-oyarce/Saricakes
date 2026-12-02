# 01 — Requerimientos

## Contexto

- **Proyecto académico** (propuesta universitaria para un curso), no un producto comercial.
  El caso de uso simulado es una pastelería pequeña.
- 1 local pequeño, 1–2 personas que comparten **un mismo login**.
- Debe alojarse en servicios **gratuitos** (front, back y base de datos).
- **Disponibilidad permanente**: la plataforma debe estar siempre disponible para el usuario, sin
  periodos de prueba que venzan, sin pausas por inactividad y sin pérdida de datos.
- Uso desde computador y, de forma deseable, desde el **celular** (ej. registrar precios en el supermercado).
- Moneda: pesos chilenos (CLP), sin decimales en la presentación.

## Módulos

### M1. Materia prima (insumos)

Catálogo de todo lo que se compra, clasificado por categoría:

- **Ingrediente** (harina, mantequilla, huevos…)
- **Envase / embalaje** (cajas, bolsas, cintas…)
- **Decoración** (sprinkles, colorantes, toppers…)
- **Otro**

Cada insumo tiene: nombre, categoría, unidad base (`g`, `ml`, `unidad`), notas y estado activo/inactivo.

**Histórico de precios (compras).** Cada vez que se compra se registra:
- fecha
- cantidad + unidad de compra (ej. `1 kg`, `500 g`, `1 L`, `30 unidad`)
- valor pagado
- si el valor **incluye IVA** o no
- proveedor / lugar de compra (opcional)
- notas (opcional; ej. "oferta", "marca X")

Los registros anteriores **nunca se sobreescriben**; se conserva todo el histórico.

**Precio a utilizar.** Por defecto se usa el **último registrado**. El usuario puede, por insumo,
**fijar un registro específico** del histórico como precio a usar (ej. ignorar una oferta puntual).

**Consulta útil para compras futuras:** ver el histórico de un insumo, el precio por unidad base
de cada compra, en qué proveedor estuvo más barato y un gráfico simple de evolución.

### M2. Recetas

- Nombre, notas/preparación (opcional).
- **Rendimiento**: cantidad + unidad (`unidad`, `g` o `ml`). Ej. "24 unidades" o "500 g".
- Lista de componentes, cada uno:
  - un **insumo** o **otra receta** (sub-receta),
  - cantidad + unidad (ej. `250 g`, `2 unidad`, `1 taza`).
- Muestra **costo total del lote** y **costo por unidad de rendimiento**.
- No se permiten ciclos (una receta no puede contenerse a sí misma directa o indirectamente).

### M3. Productos de venta

- Nombre, descripción (opcional).
- Componentes: recetas (ej. `6 unidad` de "Galleta navideña") y/o insumos directos
  (ej. `1 unidad` de "Caja kraft", `1 unidad` de "Cinta").
- Muestra **costo total** del producto.
- **Precio de venta** (opcional) y **margen objetivo** (%):
  - precio sugerido = costo / (1 − margen)
  - margen real según precio de venta ingresado
  - alerta visual si el margen real queda bajo el objetivo.

Un producto puede ser una sola unidad (1 galleta) o un pack (caja de 6).

### M4. Proveedores

Catálogo simple: nombre, notas (dirección, contacto). Se elige al registrar una compra
(o se crea al vuelo).

### M5. Configuración

- Tasa de IVA (por defecto 19 %).
- Mostrar costos **con IVA o sin IVA** (preferencia global).

### M6. Exportar a Excel

- Botón **"Exportar todo a Excel"** (en Más → Configuración) que descarga un `.xlsx` con **todos los
  datos guardados**, una hoja por tipo de dato:

  | Hoja | Contenido |
  |---|---|
  | Insumos | nombre, categoría, unidad base, precio vigente (neto y con IVA), si está fijado, activo, notas |
  | Compras | histórico completo: fecha, insumo, cantidad, unidad, valor, incluye IVA, precio por unidad base, proveedor, notas |
  | Proveedores | nombre, notas |
  | Equivalencias | insumo, medida casera, equivalencia en unidad base |
  | Recetas | nombre, rendimiento, costo del lote, costo por unidad, preparación |
  | Componentes de recetas | receta, componente (insumo o sub-receta), cantidad, unidad, costo |
  | Productos | nombre, costo, precio de venta, margen objetivo, margen real, precio sugerido |
  | Componentes de productos | producto, componente, cantidad, unidad, costo |
  | Configuración | tasa IVA, mostrar con/sin IVA, fecha de exportación |

- Nombre del archivo: `pasteleria-respaldo-AAAA-MM-DD.xlsx`.
- Montos con formato de moneda CLP, encabezados en negrita, columnas con filtro.
- Los costos calculados reflejan el momento de la exportación.
- Además, en cada lista (insumos, recetas, productos) un botón para **exportar solo esa lista**.

### M8. Stock de insumos (agregado 2026-12-01)

- **Parte de cero**: las compras registradas antes de esta función no suman. Se recomienda un **conteo inicial**.
- **Entradas**: cada compra nueva suma su cantidad (en unidad base). Editar o borrar la compra ajusta el stock.
- **Salidas — Producción**: se registra "hice N unidades de un **producto**" (ej. 10 cajas de 6 galletas).
  Se descuentan todos los insumos que consume, abriendo sus recetas y sub-recetas proporcionalmente.
  Antes de registrar se muestra una vista previa (cuánto se descuenta y cómo queda cada insumo).
  Una producción se puede **deshacer** (el stock vuelve a como estaba).
  *Decisión*: se registra por producto (no por receta) para que sea un solo paso y no se descuente dos veces.
- **Ajustes manuales**: *conteo* (deja el stock en lo que realmente hay) y *merma* (resta lo que se perdió).
  Se pueden deshacer.
- **Aviso de stock bajo**: al crear/editar un insumo se puede indicar "Avisar cuando queden menos de…"
  (con su unidad, ej. 500 g o 0,5 kg). Si el stock baja de eso, aparece un aviso en **Inicio** con enlace
  al insumo. Sin mínimo definido, el insumo no avisa.
- El stock puede quedar negativo (se usó más de lo registrado): se muestra "Sin stock" y se sugiere un conteo.

### M9. Escanear códigos de barras (agregado 2026-12-02)

- Botón **Escanear** en Insumos ("Escanear") e Inicio ("Escanear compra"): abre la cámara del celular.
  También se puede **escribir el código a mano** (sin cámara, sin permiso o en el computador).
- **Código conocido** (ya asociado a un insumo) → abre directo **"Registrar compra"** de ese insumo.
- **Código nuevo** → se consulta **Open Food Facts** (base abierta y gratuita) y se muestra nombre, marca y
  tamaño del envase si lo conoce. Opciones:
  - **Crear insumo nuevo** con esos datos precargados (nombre, unidad base según el envase);
  - **Asociarlo a un insumo que ya existe** (ej. otra marca o tamaño de la misma harina).
  En ambos casos se guarda el código y se abre "Registrar compra" con la cantidad del envase (ej. 1 kg).
- Un insumo puede tener **varios códigos**; un código pertenece a un solo insumo. En el detalle del insumo
  se ven, agregan y quitan.
- El código se valida con su dígito verificador (EAN-8, UPC-A, EAN-13, ITF-14).
- El precio **no** viene de ningún servicio: lo ingresa el usuario.
- Limitaciones: productos de feria, a granel o de panadería no tienen código; Open Food Facts tiene
  cobertura **parcial** de productos chilenos (si no lo conoce, el insumo se crea a mano una sola vez).

### M7. Acceso

- Un único usuario/contraseña definido en la configuración del servidor (no hay gestión de usuarios).
- Sesión persistente (no pedir login a cada rato en el celular).

## Reglas de negocio

1. **Recalculo automático**: los costos de recetas y productos se calculan siempre a partir del
   precio vigente de cada insumo. Si cambia un precio, cambian todas las recetas y productos que
   lo usan, incluidas las que lo usan vía sub-recetas.
2. **Conversión de unidades**:
   - Fijas: `kg ↔ g` (×1000), `L ↔ ml` (×1000), `cc = ml`.
   - Medidas caseras (`taza`, `cucharada`, `cucharadita`): se definen **por insumo** como
     equivalencia a su unidad base (ej. 1 taza de harina = 120 g), porque dependen del ingrediente.
     Son poco frecuentes; se habilitan solo si el insumo tiene la equivalencia cargada.
   - No se permite combinar unidades incompatibles sin equivalencia (ej. usar `ml` de un insumo en `g`).
3. **IVA**: cada compra guarda si su valor incluía IVA. El sistema calcula neto y bruto, y muestra
   según la preferencia global.
4. **Insumo sin precio**: si un insumo usado en una receta no tiene compras registradas, la receta
   muestra el costo como **incompleto** y señala qué insumo falta.
5. **Eliminación**: no se puede eliminar un insumo o receta que esté en uso; se puede **desactivar**.

## Fuera de alcance (v1)

- ~~Inventario / stock~~ → incorporado como M8 (stock de insumos).
- Registro de ventas.
- Múltiples usuarios o permisos.
- Costos indirectos (gas, luz, mano de obra) y merma — candidatos para v2.
- Funcionamiento offline.

## Decisiones tomadas (2026-12-01)

| # | Tema | Decisión |
|---|---|---|
| 1 | Unidades | Unidad base por insumo + conversión automática. Taza/cucharada por equivalencia por insumo (uso poco probable). |
| 2 | Precio a usar | Último registrado por defecto; opción de fijar uno del histórico por insumo. |
| 3 | Rendimiento | Las recetas tienen rendimiento; los productos pueden ser unitarios o packs. |
| 4 | Sub-recetas | Sí, una receta puede usarse en otras recetas y productos. |
| 5 | Receta vs producto | Separados: receta = producción; producto = venta (recetas + envases + decoración). |
| 6 | Usuarios | 1 login compartido con credenciales fijas en configuración. Uso en celular deseable (PWA). |
| 7 | IVA | Cada compra indica si incluye IVA; preferencia global para mostrar con/sin IVA. |
| 8 | Contexto | Proyecto universitario, no comercial. |
| 9 | Disponibilidad | Plataforma siempre disponible: hosting gratuito permanente, sin pausas ni expiración de datos. |
| 10 | Exportación | Exportar todos los datos guardados a Excel (.xlsx), una hoja por tipo de dato; y exportar cada lista por separado. |
| 11 | Importar Excel | No por ahora. |
| 12 | Stock | Producción se registra por **producto** (opción más simple y sin doble descuento). |
| 13 | Aviso de stock | El usuario define el mínimo por insumo (con su unidad); sin mínimo no avisa. |
| 14 | Stock inicial | Parte de cero; se carga con un conteo. |
| 15 | Escáner | Ambos flujos: escanear para registrar compras y para crear insumos (Open Food Facts). |
