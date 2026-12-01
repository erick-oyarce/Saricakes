import { asc } from "drizzle-orm";
import {
  crearCalculadora,
  detectarCiclo,
  type Componente,
  type CostoComponente,
  type InsumoParaCosto,
} from "@shared/costos";
import { aUnidadBase, unidadLabel, type MedidaCasera, type UnidadBase } from "@shared/unidades";
import type { ComponenteDetalle, Config } from "@shared/tipos";
import { schema, type Db } from "../db";
import { leerConfig, preciosVigentes } from "./precios";

const { insumo, equivalencia, receta, recetaItem } = schema;

export async function equivalenciasPorInsumo(db: Db) {
  const filas = await db.select().from(equivalencia);
  const m = new Map<number, Partial<Record<MedidaCasera, number>>>();
  for (const e of filas) m.set(e.insumoId, { ...m.get(e.insumoId), [e.unidad]: e.cantidadBase });
  return m;
}

export type RecetaCargada = {
  id: number;
  nombre: string;
  rendimientoCantidad: number;
  rendimientoUnidad: UnidadBase;
  preparacion: string | null;
  activo: boolean;
  componentes: Componente[];
};

/**
 * Carga todo lo necesario para costear (con 1–2 usuarios el volumen es pequeño:
 * es más simple y rápido traer todo en 5 consultas que recorrer el árbol).
 */
export async function cargarContexto(db: Db, d1: D1Database) {
  const config: Config = await leerConfig(d1);
  const [filasInsumos, vigentes, equivs, filasRecetas, filasItems] = await Promise.all([
    db.select({ id: insumo.id, nombre: insumo.nombre, unidadBase: insumo.unidadBase }).from(insumo),
    preciosVigentes(d1, config.ivaTasa),
    equivalenciasPorInsumo(db),
    db.select().from(receta).orderBy(asc(receta.nombre)),
    db.select().from(recetaItem).orderBy(asc(recetaItem.recetaId), asc(recetaItem.orden), asc(recetaItem.id)),
  ]);

  const insumos = new Map<number, InsumoParaCosto>(
    filasInsumos.map((i) => [
      i.id,
      {
        nombre: i.nombre,
        unidadBase: i.unidadBase,
        precioBaseNeto: vigentes.get(i.id)?.compra.precioBaseNeto ?? null,
        equivalencias: equivs.get(i.id) ?? {},
      },
    ]),
  );

  const recetas = new Map<number, RecetaCargada>(
    filasRecetas.map((r) => [
      r.id,
      {
        id: r.id,
        nombre: r.nombre,
        rendimientoCantidad: r.rendimientoCantidad,
        rendimientoUnidad: r.rendimientoUnidad,
        preparacion: r.preparacion,
        activo: r.activo,
        componentes: [],
      },
    ]),
  );
  for (const it of filasItems) {
    recetas.get(it.recetaId)?.componentes.push({
      tipo: it.insumoId != null ? "insumo" : "receta",
      refId: (it.insumoId ?? it.subRecetaId)!,
      cantidad: it.cantidad,
      unidad: it.unidad,
    });
  }

  const calc = crearCalculadora({ insumo: (id) => insumos.get(id), receta: (id) => recetas.get(id) });
  const subRecetasDe = (id: number) =>
    recetas.get(id)?.componentes.filter((c) => c.tipo === "receta").map((c) => c.refId) ?? [];

  return { config, insumos, recetas, calc, subRecetasDe };
}

export type Contexto = Awaited<ReturnType<typeof cargarContexto>>;

/** Detalle por línea (nombre, unidad de referencia, costo y problema) para recetas y productos. */
export function detallarComponentes(
  ctx: Contexto,
  componentes: Componente[],
  costo: { componentes: CostoComponente[] } | null,
): ComponenteDetalle[] {
  return componentes.map((comp, i) => {
    const ins = comp.tipo === "insumo" ? ctx.insumos.get(comp.refId) : undefined;
    const rec = comp.tipo === "receta" ? ctx.recetas.get(comp.refId) : undefined;
    const cc = costo?.componentes[i];
    return {
      ...comp,
      nombre: ins?.nombre ?? rec?.nombre ?? "(eliminado)",
      unidadRef: ins?.unidadBase ?? rec?.rendimientoUnidad ?? "unidad",
      costoNeto: cc?.costoNeto ?? null,
      incompleto: cc?.incompleto ?? true,
      // problema puede ser null (sin problema); solo es "ciclo" si no hubo cálculo
      problema: cc ? cc.problema : "ciclo",
    };
  });
}

export const nombresFaltantes = (ctx: Contexto, ids: number[]) =>
  ids.map((id) => ({ id, nombre: ctx.insumos.get(id)?.nombre ?? "?" }));

/**
 * Valida componentes de una receta o producto: que existan, unidades compatibles y sin ciclos.
 * Devuelve errores con la forma { "componentes.N.campo": mensaje }.
 */
export function validarComponentes(
  ctx: Contexto,
  componentes: Componente[],
  recetaId: number | null,
): Record<string, string> {
  const errores: Record<string, string> = {};
  componentes.forEach((c, i) => {
    const k = `componentes.${i}`;
    if (c.tipo === "insumo") {
      const ins = ctx.insumos.get(c.refId);
      if (!ins) errores[`${k}.refId`] = "El insumo no existe.";
      else if (aUnidadBase(c.cantidad, c.unidad, ins.unidadBase, ins.equivalencias) == null)
        errores[`${k}.unidad`] =
          `"${unidadLabel(c.unidad)}" no sirve para ${ins.nombre} (se mide en ${unidadLabel(ins.unidadBase)}` +
          `${["taza", "cucharada", "cucharadita"].includes(c.unidad) ? "; define la medida casera en el insumo" : ""}).`;
    } else {
      const sub = ctx.recetas.get(c.refId);
      if (!sub) errores[`${k}.refId`] = "La receta no existe.";
      else if (c.refId === recetaId) errores[`${k}.refId`] = "Una receta no puede usarse a sí misma.";
      else if (aUnidadBase(c.cantidad, c.unidad, sub.rendimientoUnidad) == null)
        errores[`${k}.unidad`] =
          `"${unidadLabel(c.unidad)}" no sirve para ${sub.nombre} (rinde en ${unidadLabel(sub.rendimientoUnidad)}).`;
    }
  });

  const subIds = componentes.filter((c) => c.tipo === "receta").map((c) => c.refId);
  const ciclo = detectarCiclo(recetaId, subIds, ctx.subRecetasDe);
  if (ciclo != null) {
    const i = componentes.findIndex((c) => c.tipo === "receta" && c.refId === ciclo);
    // ??= : si ya tiene un error más específico (ej. auto-referencia), se conserva
    errores[`componentes.${i}.refId`] ??=
      `"${ctx.recetas.get(ciclo)?.nombre}" ya usa esta receta (directa o indirectamente): se formaría un ciclo.`;
  }
  return errores;
}
