// Cálculo de costos de recetas y productos (doc/03-modelo-datos.md › Fórmulas).
// Puro y compartido: la API lo usa con todos los datos; el editor del front lo usa
// para mostrar el costo en vivo mientras se arma una receta.
import { aUnidadBase, type MedidaCasera, type UnidadBase } from "./unidades";

export type TipoComponente = "insumo" | "receta";

export type Componente = {
  tipo: TipoComponente;
  refId: number;
  cantidad: number;
  unidad: string;
};

export type InsumoParaCosto = {
  nombre: string;
  unidadBase: UnidadBase;
  /** Precio neto por unidad base. null = sin compras registradas. */
  precioBaseNeto: number | null;
  equivalencias: Partial<Record<MedidaCasera, number>>;
};

export type RecetaParaCosto = {
  nombre: string;
  rendimientoCantidad: number;
  rendimientoUnidad: UnidadBase;
} & (
  | { componentes: Componente[] }
  /** Costo ya calculado (el front usa los valores que entrega la API). */
  | { precalculado: { unitarioNeto: number; incompleto: boolean; faltantes: number[] } }
);

export type ProblemaComponente = "sin-precio" | "unidad" | "no-existe" | "ciclo";

export type CostoComponente = {
  /** Costo neto del componente (parcial si `incompleto`). null si no se pudo calcular. */
  costoNeto: number | null;
  incompleto: boolean;
  problema: ProblemaComponente | null;
};

export type CostoTotal = {
  totalNeto: number;
  incompleto: boolean;
  /** IDs de insumos sin precio que afectan el costo (directos o vía sub-recetas). */
  faltantes: number[];
  componentes: CostoComponente[];
};

export type CostoReceta = CostoTotal & { unitarioNeto: number };

export function crearCalculadora(fuentes: {
  insumo: (id: number) => InsumoParaCosto | undefined;
  receta: (id: number) => RecetaParaCosto | undefined;
}) {
  const memo = new Map<number, CostoReceta>();
  const enCurso = new Set<number>();

  function costoComponente(c: Componente, faltantes: Set<number>): CostoComponente {
    if (c.tipo === "insumo") {
      const i = fuentes.insumo(c.refId);
      if (!i) return { costoNeto: null, incompleto: true, problema: "no-existe" };
      const cantBase = aUnidadBase(c.cantidad, c.unidad, i.unidadBase, i.equivalencias);
      if (cantBase == null) return { costoNeto: null, incompleto: true, problema: "unidad" };
      if (i.precioBaseNeto == null) {
        faltantes.add(c.refId);
        return { costoNeto: null, incompleto: true, problema: "sin-precio" };
      }
      return { costoNeto: cantBase * i.precioBaseNeto, incompleto: false, problema: null };
    }

    const r = fuentes.receta(c.refId);
    if (!r) return { costoNeto: null, incompleto: true, problema: "no-existe" };
    const cantRend = aUnidadBase(c.cantidad, c.unidad, r.rendimientoUnidad);
    if (cantRend == null) return { costoNeto: null, incompleto: true, problema: "unidad" };
    const sub = costoReceta(c.refId);
    if (!sub) return { costoNeto: null, incompleto: true, problema: "ciclo" };
    sub.faltantes.forEach((f) => faltantes.add(f));
    return { costoNeto: cantRend * sub.unitarioNeto, incompleto: sub.incompleto, problema: null };
  }

  /** Suma una lista de componentes (receta, producto o el borrador del editor). */
  function costoComponentes(lista: Componente[]): CostoTotal {
    const faltantes = new Set<number>();
    const componentes = lista.map((c) => costoComponente(c, faltantes));
    return {
      totalNeto: componentes.reduce((s, c) => s + (c.costoNeto ?? 0), 0),
      incompleto: componentes.some((c) => c.incompleto),
      faltantes: [...faltantes],
      componentes,
    };
  }

  /** Costo de una receta guardada (memoizado). null si hay un ciclo. */
  function costoReceta(id: number): CostoReceta | null {
    const hecho = memo.get(id);
    if (hecho) return hecho;
    if (enCurso.has(id)) return null;
    const r = fuentes.receta(id);
    if (!r) return null;

    let res: CostoReceta;
    if ("precalculado" in r) {
      const p = r.precalculado;
      res = {
        totalNeto: p.unitarioNeto * r.rendimientoCantidad,
        unitarioNeto: p.unitarioNeto,
        incompleto: p.incompleto,
        faltantes: p.faltantes,
        componentes: [],
      };
    } else {
      enCurso.add(id);
      const t = costoComponentes(r.componentes);
      enCurso.delete(id);
      res = { ...t, unitarioNeto: t.totalNeto / r.rendimientoCantidad };
    }
    memo.set(id, res);
    return res;
  }

  return { costoReceta, costoComponentes };
}

/**
 * ¿Agregar estas sub-recetas a `recetaId` crea un ciclo?
 * `subRecetasDe(id)` devuelve las sub-recetas que usa cada receta guardada.
 * Devuelve el ID de la sub-receta que provoca el ciclo, o null.
 */
export function detectarCiclo(
  recetaId: number | null,
  nuevasSubRecetas: number[],
  subRecetasDe: (id: number) => number[],
): number | null {
  if (recetaId == null) return null; // receta nueva: nadie la usa todavía
  for (const inicio of nuevasSubRecetas) {
    const pila = [inicio];
    const vistos = new Set<number>();
    while (pila.length) {
      const actual = pila.pop()!;
      if (actual === recetaId) return inicio;
      if (vistos.has(actual)) continue;
      vistos.add(actual);
      pila.push(...subRecetasDe(actual));
    }
  }
  return null;
}
