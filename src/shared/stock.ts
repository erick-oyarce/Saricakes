// Stock de insumos (doc/01-requerimientos.md › M8).
// Compartido front/API: "despiezar" un producto en los insumos que consume y evaluar alertas.
import type { Componente, InsumoParaCosto } from "./costos";
import { aUnidadBase, type UnidadBase } from "./unidades";

type InsumoParaStock = Pick<InsumoParaCosto, "nombre" | "unidadBase" | "equivalencias">;
type RecetaParaStock = { nombre: string; rendimientoCantidad: number; rendimientoUnidad: UnidadBase; componentes: Componente[] };

export type Despiece = {
  /** Cantidad en unidad base que consume cada insumo. */
  consumo: Map<number, number>;
  /** Componentes que no se pudieron convertir (unidad incompatible, inexistente o ciclo). */
  problemas: { nombre: string; motivo: "unidad" | "no-existe" | "ciclo" }[];
};

/**
 * Cuánto de cada insumo se consume al producir `veces` unidades de una lista de componentes
 * (un producto). Las recetas se abren recursivamente: usar 6 galletas de una receta que rinde 24
 * consume 6/24 de cada ingrediente (y de sus sub-recetas).
 */
export function despiezar(
  componentes: Componente[],
  veces: number,
  fuentes: { insumo: (id: number) => InsumoParaStock | undefined; receta: (id: number) => RecetaParaStock | undefined },
): Despiece {
  const consumo = new Map<number, number>();
  const problemas: Despiece["problemas"] = [];

  function abrir(lista: Componente[], factor: number, camino: Set<number>) {
    for (const c of lista) {
      if (c.tipo === "insumo") {
        const i = fuentes.insumo(c.refId);
        if (!i) {
          problemas.push({ nombre: `Insumo #${c.refId}`, motivo: "no-existe" });
          continue;
        }
        const base = aUnidadBase(c.cantidad, c.unidad, i.unidadBase, i.equivalencias);
        if (base == null) {
          problemas.push({ nombre: i.nombre, motivo: "unidad" });
          continue;
        }
        consumo.set(c.refId, (consumo.get(c.refId) ?? 0) + base * factor);
      } else {
        const r = fuentes.receta(c.refId);
        if (!r) {
          problemas.push({ nombre: `Receta #${c.refId}`, motivo: "no-existe" });
          continue;
        }
        if (camino.has(c.refId)) {
          problemas.push({ nombre: r.nombre, motivo: "ciclo" });
          continue;
        }
        const enRend = aUnidadBase(c.cantidad, c.unidad, r.rendimientoUnidad);
        if (enRend == null) {
          problemas.push({ nombre: r.nombre, motivo: "unidad" });
          continue;
        }
        abrir(r.componentes, (factor * enRend) / r.rendimientoCantidad, new Set(camino).add(c.refId));
      }
    }
  }

  abrir(componentes, veces, new Set());
  return { consumo, problemas };
}

export type EstadoStock = "ok" | "bajo" | "agotado" | "sin-minimo";

/**
 * - agotado: stock ≤ 0 (o negativo: se usó más de lo registrado → conviene hacer un conteo)
 * - bajo: stock por debajo del mínimo que definió el usuario
 * - sin-minimo: el usuario no pidió aviso para este insumo
 */
export function estadoStock(stock: number, minimo: number | null): EstadoStock {
  if (minimo == null) return stock <= 0 ? "agotado" : "sin-minimo";
  if (stock <= 0) return "agotado";
  return stock < minimo ? "bajo" : "ok";
}

/** ¿Debe aparecer en el aviso de Inicio? Solo si el usuario definió un mínimo. */
export const requiereAviso = (stock: number, minimo: number | null) =>
  minimo != null && (stock <= 0 || stock < minimo);
