// Tipos de las respuestas de la API (compartidos front/API).
import type { Categoria, MedidaCasera, UnidadBase } from "./unidades";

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
};

export type Equivalencia = { unidad: MedidaCasera; cantidadBase: number };

export type UsoInsumo = { tipo: "receta" | "producto"; id: number; nombre: string };

export type InsumoDetalle = InsumoResumen & {
  compras: Compra[]; // más reciente primero
  equivalencias: Equivalencia[];
  usadoEn: UsoInsumo[];
};

export type Resumen = {
  insumos: number;
  insumosSinPrecio: number;
  recetas: number;
  productos: number;
  ultimasCompras: (Pick<Compra, "id" | "fecha" | "cantidad" | "unidad" | "valor" | "incluyeIva" | "precioBaseNeto"> & {
    insumoId: number;
    insumoNombre: string;
    unidadBase: UnidadBase;
    variacion: number | null;
  })[];
};
