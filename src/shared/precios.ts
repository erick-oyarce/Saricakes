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

/** Variación porcentual (ej. 0.08 = +8 %). null si no hay base de comparación. */
export function variacion(actual: number, anterior: number | null | undefined): number | null {
  if (anterior == null || anterior === 0) return null;
  return (actual - anterior) / anterior;
}
