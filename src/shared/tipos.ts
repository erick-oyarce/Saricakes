// Tipos de las respuestas de la API (compartidos front/API).
import type { Categoria, MedidaCasera, UnidadBase } from "./unidades";
import type { AnalisisPrecio } from "./precios";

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

export type InsumoDetalle = InsumoResumen & {
  compras: Compra[]; // más reciente primero
  equivalencias: Equivalencia[];
  usadoEn: UsoInsumo[];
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
};

export type Resumen = {
  insumos: number;
  insumosSinPrecio: number;
  recetas: number;
  productos: number;
  /** Productos activos con margen bajo el objetivo o con pérdida. */
  productosMargenBajo: { id: number; nombre: string; estado: "bajo" | "perdida"; margenReal: number | null }[];
  ultimasCompras: (Pick<Compra, "id" | "fecha" | "cantidad" | "unidad" | "valor" | "incluyeIva" | "precioBaseNeto"> & {
    insumoId: number;
    insumoNombre: string;
    unidadBase: UnidadBase;
    variacion: number | null;
  })[];
};
