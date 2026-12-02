// Tipos de las respuestas de la API (compartidos front/API).
import type { Categoria, MedidaCasera, UnidadBase } from "./unidades";
import type { AnalisisPrecio } from "./precios";
import type { EstadoStock } from "./stock";

export type Config = {
  ivaTasa: number;
  mostrarConIva: boolean;
};

export type Proveedor = {
  id: number;
  nombre: string;
  notas: string | null;
  compras: number; // cantidad de compras asociadas
};

export type Compra = {
  id: number;
  insumoId: number;
  fecha: string;
  cantidad: number;
  unidad: string;
  cantidadBase: number;
  valor: number;
  incluyeIva: boolean;
  proveedorId: number | null;
  proveedorNombre: string | null;
  notas: string | null;
  creadoEn: string;
  /** Precio neto por unidad base. */
  precioBaseNeto: number;
};

export type InsumoResumen = {
  id: number;
  nombre: string;
  categoria: Categoria;
  unidadBase: UnidadBase;
  activo: boolean;
  notas: string | null;
  precioFijado: boolean;
  /** Compra que define el precio vigente (fijada o la última). null = sin precio. */
  vigente: Pick<
    Compra,
    "id" | "fecha" | "cantidad" | "unidad" | "valor" | "incluyeIva" | "proveedorNombre" | "precioBaseNeto"
  > | null;
  /** Variación del precio vigente respecto a la compra anterior. */
  variacion: number | null;
  /** Medidas caseras definidas (para usarlas en recetas). */
  equivalencias: Partial<Record<MedidaCasera, number>>;
  /** Stock actual en unidad base (suma de movimientos; puede ser negativo). */
  stock: number;
  /** Aviso cuando el stock baje de esto (unidad base). null = sin aviso. */
  stockMinimo: number | null;
  estadoStock: EstadoStock;
  /** true si el insumo tiene algún movimiento de stock (si no, el stock "0" es solo que nunca se contó). */
  stockControlado: boolean;
};

export type CodigoBarras = { codigo: string; descripcion: string | null };

/** Respuesta de GET /api/codigos/:codigo — a qué insumo corresponde y qué dice Open Food Facts. */
export type ConsultaCodigo = {
  codigo: string;
  /** Insumo ya asociado a este código (null si es nuevo). */
  insumo: { id: number; nombre: string; unidadBase: UnidadBase } | null;
  /** Datos de Open Food Facts (solo si el código es nuevo y el producto existe allí). */
  producto: {
    nombre: string;
    marca: string | null;
    /** Cantidad del envase interpretada (ej. 1 kg), para precargar la compra. */
    envase: { cantidad: number; unidad: string; unidadBase: UnidadBase } | null;
    imagen: string | null;
  } | null;
  /** true si no se pudo consultar Open Food Facts (sin conexión, caído…). */
  sinServicio: boolean;
};

export type MovimientoStock = {
  id: number;
  tipo: "compra" | "produccion" | "conteo" | "merma";
  cantidad: number;
  fecha: string;
  notas: string | null;
  /** Producto de la producción (si tipo = produccion). */
  productoNombre: string | null;
  creadoEn: string;
};

export type ConsumoInsumo = {
  insumoId: number;
  nombre: string;
  unidadBase: UnidadBase;
  cantidad: number;
  stockActual: number;
  stockDespues: number;
  stockMinimo: number | null;
  estadoDespues: EstadoStock;
};

export type SimulacionProduccion = {
  consumo: ConsumoInsumo[];
  problemas: { nombre: string; motivo: "unidad" | "no-existe" | "ciclo" }[];
};

export type Produccion = {
  id: number;
  productoId: number | null;
  productoNombre: string;
  cantidad: number;
  fecha: string;
  notas: string | null;
  creadoEn: string;
  /** Insumos descontados (cantidad positiva en unidad base). */
  consumo: { insumoId: number; nombre: string; unidadBase: UnidadBase; cantidad: number }[];
};

// ---------- Recetas ----------

export type Uso = { tipo: "receta" | "producto"; id: number; nombre: string };

export type RecetaResumen = {
  id: number;
  nombre: string;
  rendimientoCantidad: number;
  rendimientoUnidad: UnidadBase;
  activo: boolean;
  componentes: number;
  /** Costo neto del lote completo (parcial si `incompleto`). */
  costoLoteNeto: number;
  /** Costo neto por unidad de rendimiento. */
  costoUnitarioNeto: number;
  incompleto: boolean;
  /** IDs de insumos sin precio que afectan el costo. */
  faltantes: number[];
};

export type ComponenteDetalle = {
  tipo: "insumo" | "receta";
  refId: number;
  nombre: string;
  /** Unidad base del insumo o unidad de rendimiento de la sub-receta. */
  unidadRef: UnidadBase;
  cantidad: number;
  unidad: string;
  costoNeto: number | null;
  incompleto: boolean;
  problema: "sin-precio" | "unidad" | "no-existe" | "ciclo" | null;
};

// ---------- Productos ----------

export type ProductoResumen = {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  componentes: number;
  precioVenta: number | null;
  precioVentaIncluyeIva: boolean;
  margenObjetivo: number | null;
  costoNeto: number;
  incompleto: boolean;
  faltantes: number[];
  analisis: AnalisisPrecio;
};

export type ProductoDetalle = ProductoResumen & {
  detalle: ComponenteDetalle[];
  faltantesNombres: { id: number; nombre: string }[];
};

export type RecetaDetalle = RecetaResumen & {
  preparacion: string | null;
  detalle: ComponenteDetalle[];
  faltantesNombres: { id: number; nombre: string }[];
  usadaEn: Uso[];
};

export type Equivalencia = { unidad: MedidaCasera; cantidadBase: number };

export type UsoInsumo = { tipo: "receta" | "producto"; id: number; nombre: string };

export type InsumoDetalle = Omit<InsumoResumen, "equivalencias"> & {
  compras: Compra[]; // más reciente primero
  equivalencias: Equivalencia[];
  usadoEn: UsoInsumo[];
  /** Últimos movimientos de stock (más reciente primero). */
  movimientos: MovimientoStock[];
  codigos: CodigoBarras[];
};

/** Respaldo completo para exportar a Excel (GET /api/export). Montos de costo siempre netos. */
export type Exportacion = {
  fecha: string;
  config: Config;
  proveedores: Proveedor[];
  insumos: InsumoResumen[];
  compras: (Compra & { insumoNombre: string; unidadBase: UnidadBase })[];
  equivalencias: (Equivalencia & { insumoNombre: string; unidadBase: UnidadBase })[];
  recetas: (RecetaResumen & { preparacion: string | null; detalle: ComponenteDetalle[] })[];
  productos: (ProductoResumen & { detalle: ComponenteDetalle[] })[];
  movimientos: (MovimientoStock & { insumoNombre: string; unidadBase: UnidadBase })[];
  producciones: Omit<Produccion, "consumo">[];
  codigos: (CodigoBarras & { insumoNombre: string })[];
};

export type Resumen = {
  insumos: number;
  insumosSinPrecio: number;
  recetas: number;
  productos: number;
  /** Insumos activos con aviso definido y stock bajo el mínimo (o agotado). */
  insumosStockBajo: { id: number; nombre: string; unidadBase: UnidadBase; stock: number; stockMinimo: number }[];
  /** Productos activos con margen bajo el objetivo o con pérdida. */
  productosMargenBajo: { id: number; nombre: string; estado: "bajo" | "perdida"; margenReal: number | null }[];
  ultimasCompras: (Pick<Compra, "id" | "fecha" | "cantidad" | "unidad" | "valor" | "incluyeIva" | "precioBaseNeto"> & {
    insumoId: number;
    insumoNombre: string;
    unidadBase: UnidadBase;
    variacion: number | null;
  })[];
};
