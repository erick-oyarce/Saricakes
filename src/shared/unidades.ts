// Unidades de medida y conversión a unidad base.
// Compartido entre el front y la API.

export const UNIDADES_BASE = ["g", "ml", "unidad"] as const;
export type UnidadBase = (typeof UNIDADES_BASE)[number];

export const MEDIDAS_CASERAS = ["taza", "cucharada", "cucharadita"] as const;
export type MedidaCasera = (typeof MEDIDAS_CASERAS)[number];

export const CATEGORIAS = ["ingrediente", "envase", "decoracion", "otro"] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const CATEGORIA_LABEL: Record<Categoria, string> = {
  ingrediente: "Ingrediente",
  envase: "Envase / embalaje",
  decoracion: "Decoración",
  otro: "Otro",
};

/** Unidades fijas convertibles a cada unidad base. */
const FACTORES: Record<UnidadBase, Record<string, number>> = {
  g: { g: 1, kg: 1000 },
  ml: { ml: 1, cc: 1, l: 1000 },
  unidad: { unidad: 1 },
};

/** Unidades que se pueden usar con un insumo de cierta unidad base (sin contar medidas caseras). */
export function unidadesCompatibles(base: UnidadBase): string[] {
  return Object.keys(FACTORES[base]);
}

/**
 * Convierte una cantidad a la unidad base del insumo.
 * `equivalencias` = medidas caseras definidas para ese insumo (ej. { taza: 120 }).
 * Devuelve null si la unidad no es compatible.
 */
export function aUnidadBase(
  cantidad: number,
  unidad: string,
  base: UnidadBase,
  equivalencias: Partial<Record<MedidaCasera, number>> = {},
): number | null {
  const u = unidad.toLowerCase();
  const factor = FACTORES[base][u];
  if (factor !== undefined) return cantidad * factor;
  const eq = equivalencias[u as MedidaCasera];
  if (eq !== undefined) return cantidad * eq;
  return null;
}
