import { despiezar, estadoStock } from "@shared/stock";
import type { Componente } from "@shared/costos";
import type { SimulacionProduccion } from "@shared/tipos";
import type { Contexto } from "./costos";

/** Stock actual de cada insumo con movimientos (suma en unidad base). */
export async function stockPorInsumo(d1: D1Database): Promise<Map<number, number>> {
  const { results } = await d1
    .prepare("SELECT insumo_id, SUM(cantidad) AS stock FROM movimiento_stock GROUP BY insumo_id")
    .all<{ insumo_id: number; stock: number }>();
  return new Map(results.map((r) => [r.insumo_id, r.stock]));
}

/** Mínimos definidos por el usuario (unidad base). */
export async function minimosPorInsumo(d1: D1Database): Promise<Map<number, number | null>> {
  const { results } = await d1.prepare("SELECT id, stock_minimo FROM insumo").all<{ id: number; stock_minimo: number | null }>();
  return new Map(results.map((r) => [r.id, r.stock_minimo]));
}

/** Qué insumos (y cuánto) consume producir `cantidad` unidades de un producto, y cómo queda el stock. */
export function simularProduccion(
  ctx: Contexto,
  componentes: Componente[],
  cantidad: number,
  stock: Map<number, number>,
  minimos: Map<number, number | null>,
): SimulacionProduccion {
  const { consumo, problemas } = despiezar(componentes, cantidad, {
    insumo: (id) => ctx.insumos.get(id),
    receta: (id) => ctx.recetas.get(id),
  });
  return {
    consumo: [...consumo.entries()]
      .map(([insumoId, usado]) => {
        const i = ctx.insumos.get(insumoId)!;
        const actual = stock.get(insumoId) ?? 0;
        const despues = actual - usado;
        const minimo = minimos.get(insumoId) ?? null;
        return {
          insumoId,
          nombre: i.nombre,
          unidadBase: i.unidadBase,
          cantidad: usado,
          stockActual: actual,
          stockDespues: despues,
          stockMinimo: minimo,
          estadoDespues: estadoStock(despues, minimo),
        };
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    problemas,
  };
}
