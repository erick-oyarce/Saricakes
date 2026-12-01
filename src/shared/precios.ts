// Cálculo de precios (doc/03-modelo-datos.md › Fórmulas). Todo se calcula NETO;
// el IVA se agrega solo al mostrar, según la configuración.

export const IVA_POR_DEFECTO = 0.19;

/** Valor neto pagado en una compra. */
export function valorNeto(valor: number, incluyeIva: boolean, iva: number): number {
  return incluyeIva ? valor / (1 + iva) : valor;
}

/** Precio neto por unidad base (ej. $ por gramo) de una compra. */
export function precioBaseNeto(
  c: { valor: number; incluyeIva: boolean; cantidadBase: number },
  iva: number,
): number {
  return valorNeto(c.valor, c.incluyeIva, iva) / c.cantidadBase;
}

/** Convierte un monto neto a lo que se muestra según la configuración. */
export function paraMostrar(neto: number, iva: number, conIva: boolean): number {
  return conIva ? neto * (1 + iva) : neto;
}

export type EstadoMargen = "ok" | "bajo" | "perdida" | "sin-precio" | "sin-objetivo";

export type AnalisisPrecio = {
  costoNeto: number;
  /** Precio de venta sin IVA. null si no se definió precio. */
  precioVentaNeto: number | null;
  /** Ganancia neta por unidad vendida. */
  gananciaNeto: number | null;
  /** Margen sobre el precio de venta: ganancia / precio (sin IVA). */
  margenReal: number | null;
  margenObjetivo: number | null;
  /** Precio neto que logra el margen objetivo: costo / (1 − margen). */
  precioSugeridoNeto: number | null;
  estado: EstadoMargen;
};

/**
 * Análisis de precio de un producto (doc/03-modelo-datos.md › Costo de un producto).
 * Margen = (precio − costo) / precio, todo sin IVA.
 */
export function analizarPrecio(
  p: { costoNeto: number; precioVenta: number | null; precioVentaIncluyeIva: boolean; margenObjetivo: number | null },
  iva: number,
): AnalisisPrecio {
  const precioVentaNeto = p.precioVenta != null ? valorNeto(p.precioVenta, p.precioVentaIncluyeIva, iva) : null;
  const gananciaNeto = precioVentaNeto != null ? precioVentaNeto - p.costoNeto : null;
  const margenReal = precioVentaNeto ? gananciaNeto! / precioVentaNeto : null;
  const precioSugeridoNeto =
    p.margenObjetivo != null && p.margenObjetivo < 1 ? p.costoNeto / (1 - p.margenObjetivo) : null;

  let estado: EstadoMargen;
  if (precioVentaNeto == null) estado = "sin-precio";
  else if (gananciaNeto! < 0) estado = "perdida";
  else if (p.margenObjetivo == null) estado = "sin-objetivo";
  else estado = margenReal! + 1e-9 >= p.margenObjetivo ? "ok" : "bajo";

  return {
    costoNeto: p.costoNeto,
    precioVentaNeto,
    gananciaNeto,
    margenReal,
    margenObjetivo: p.margenObjetivo,
    precioSugeridoNeto,
    estado,
  };
}

/** Redondea un precio hacia arriba a múltiplos de `paso` (ej. $2.483 → $2.490). */
export function redondearPrecio(n: number, paso = 10): number {
  return Math.ceil(n / paso) * paso;
}

/** Variación porcentual (ej. 0.08 = +8 %). null si no hay base de comparación. */
export function variacion(actual: number, anterior: number | null | undefined): number | null {
  if (anterior == null || anterior === 0) return null;
  return (actual - anterior) / anterior;
}
