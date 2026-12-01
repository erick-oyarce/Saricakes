import { precioBaseNeto, variacion, IVA_POR_DEFECTO } from "@shared/precios";
import type { Config } from "@shared/tipos";

// Consultas de precios vigentes. Se usa SQL directo (D1) porque necesita funciones de ventana.

export async function leerConfig(d1: D1Database): Promise<Config> {
  const { results } = await d1.prepare("SELECT clave, valor FROM config").all<{ clave: string; valor: string }>();
  const m = new Map(results.map((r) => [r.clave, r.valor]));
  const iva = Number(m.get("iva_tasa"));
  return {
    ivaTasa: Number.isFinite(iva) ? iva : IVA_POR_DEFECTO,
    mostrarConIva: m.get("mostrar_con_iva") !== "0",
  };
}

type FilaVigente = {
  id: number;
  insumo_id: number;
  fecha: string;
  cantidad: number;
  unidad: string;
  cantidad_base: number;
  valor: number;
  incluye_iva: number;
  proveedor_nombre: string | null;
  ant_valor: number | null;
  ant_iva: number | null;
  ant_cb: number | null;
};

// Orden "más reciente primero"; LEAD sobre ese orden = compra anterior en el tiempo.
const CTE_ORDENADAS = `
  WITH o AS (
    SELECT c.id, c.insumo_id, c.fecha, c.cantidad, c.unidad, c.cantidad_base, c.valor, c.incluye_iva,
           c.creado_en, p.nombre AS proveedor_nombre,
           ROW_NUMBER()          OVER w AS rn,
           LEAD(c.valor)         OVER w AS ant_valor,
           LEAD(c.incluye_iva)   OVER w AS ant_iva,
           LEAD(c.cantidad_base) OVER w AS ant_cb
    FROM compra c
    LEFT JOIN proveedor p ON p.id = c.proveedor_id
    WINDOW w AS (PARTITION BY c.insumo_id ORDER BY c.fecha DESC, c.creado_en DESC, c.id DESC)
  )`;

export type Vigente = {
  compra: {
    id: number;
    fecha: string;
    cantidad: number;
    unidad: string;
    valor: number;
    incluyeIva: boolean;
    proveedorNombre: string | null;
    precioBaseNeto: number;
  };
  variacion: number | null;
};

function aVigente(f: FilaVigente, iva: number): Vigente {
  const actual = precioBaseNeto({ valor: f.valor, incluyeIva: !!f.incluye_iva, cantidadBase: f.cantidad_base }, iva);
  const anterior =
    f.ant_valor != null && f.ant_cb != null
      ? precioBaseNeto({ valor: f.ant_valor, incluyeIva: !!f.ant_iva, cantidadBase: f.ant_cb }, iva)
      : null;
  return {
    compra: {
      id: f.id,
      fecha: f.fecha,
      cantidad: f.cantidad,
      unidad: f.unidad,
      valor: f.valor,
      incluyeIva: !!f.incluye_iva,
      proveedorNombre: f.proveedor_nombre,
      precioBaseNeto: actual,
    },
    variacion: variacion(actual, anterior),
  };
}

/** Precio vigente (fijado o última compra) de cada insumo que tenga compras. */
export async function preciosVigentes(d1: D1Database, iva: number): Promise<Map<number, Vigente>> {
  const { results } = await d1
    .prepare(
      `${CTE_ORDENADAS}
       SELECT o.* FROM o JOIN insumo i ON i.id = o.insumo_id
       WHERE (i.precio_fijado_compra_id IS NULL AND o.rn = 1) OR o.id = i.precio_fijado_compra_id`,
    )
    .all<FilaVigente>();
  return new Map(results.map((f) => [f.insumo_id, aVigente(f, iva)]));
}

/** Últimas compras registradas (para Inicio), con variación respecto a la compra anterior del mismo insumo. */
export async function ultimasCompras(d1: D1Database, iva: number, limite = 5) {
  const { results } = await d1
    .prepare(
      `${CTE_ORDENADAS}
       SELECT o.*, i.nombre AS insumo_nombre, i.unidad_base
       FROM o JOIN insumo i ON i.id = o.insumo_id
       ORDER BY o.creado_en DESC, o.id DESC LIMIT ?`,
    )
    .bind(limite)
    .all<FilaVigente & { insumo_nombre: string; unidad_base: "g" | "ml" | "unidad" }>();
  return results.map((f) => {
    const v = aVigente(f, iva);
    return {
      ...v.compra,
      insumoId: f.insumo_id,
      insumoNombre: f.insumo_nombre,
      unidadBase: f.unidad_base,
      variacion: v.variacion,
    };
  });
}
