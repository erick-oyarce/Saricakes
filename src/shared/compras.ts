import type { Compra } from "./tipos";

type CompraMin = Pick<Compra, "id" | "precioBaseNeto" | "proveedorNombre">;

export type FilaProveedor<C extends CompraMin = Compra> = { proveedor: string; compra: C; dif: number };

/**
 * Último precio de cada proveedor (lo que sirve para la próxima compra), del más barato al más caro.
 * `compras` debe venir ordenado de la más reciente a la más antigua. Las compras sin proveedor se omiten.
 * `dif` = cuánto más caro es respecto al más barato (0,1 = 10 %).
 */
export function compararProveedores<C extends CompraMin>(compras: C[]): FilaProveedor<C>[] {
  const ultimo = new Map<string, C>();
  for (const k of compras) {
    const p = k.proveedorNombre ?? "";
    if (p && !ultimo.has(p)) ultimo.set(p, k);
  }
  const filas = [...ultimo.entries()]
    .map(([proveedor, compra]) => ({ proveedor, compra }))
    .sort((a, b) => a.compra.precioBaseNeto - b.compra.precioBaseNeto);
  const min = filas[0]?.compra.precioBaseNeto ?? 0;
  return filas.map((f) => ({ ...f, dif: min ? (f.compra.precioBaseNeto - min) / min : 0 }));
}

/** ID de la compra con el precio por unidad base más bajo del histórico (solo si hay 2+ compras). */
export function compraMasBarata(compras: CompraMin[]): number | null {
  if (compras.length < 2) return null;
  return compras.reduce((m, k) => (k.precioBaseNeto < m.precioBaseNeto ? k : m)).id;
}
