// Códigos de barras (doc/01-requerimientos.md › M9). Compartido front/API.
import type { UnidadBase } from "./unidades";

/** Deja solo dígitos (los lectores a veces agregan espacios o saltos de línea). */
export const limpiarCodigo = (s: string) => s.replace(/\D/g, "");

/**
 * Valida EAN-8, UPC-A (12), EAN-13 e ITF-14 por su dígito verificador (módulo 10, pesos 3/1 desde la derecha).
 * Atrapa errores al tipear un código a mano.
 */
export function codigoValido(codigo: string): boolean {
  if (!/^\d+$/.test(codigo) || ![8, 12, 13, 14].includes(codigo.length)) return false;
  const digitos = codigo.split("").map(Number);
  const verificador = digitos.pop()!;
  const suma = digitos.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === verificador;
}

export type CantidadEnvase = { cantidad: number; unidad: string; unidadBase: UnidadBase };

const UNIDADES: Record<string, { unidad: string; base: UnidadBase; factor?: number }> = {
  g: { unidad: "g", base: "g" },
  gr: { unidad: "g", base: "g" },
  grs: { unidad: "g", base: "g" },
  kg: { unidad: "kg", base: "g" },
  mg: { unidad: "g", base: "g", factor: 0.001 },
  ml: { unidad: "ml", base: "ml" },
  cc: { unidad: "ml", base: "ml" },
  cl: { unidad: "ml", base: "ml", factor: 10 },
  dl: { unidad: "ml", base: "ml", factor: 100 },
  l: { unidad: "l", base: "ml" },
  lt: { unidad: "l", base: "ml" },
  lts: { unidad: "l", base: "ml" },
  u: { unidad: "unidad", base: "unidad" },
  un: { unidad: "unidad", base: "unidad" },
  unid: { unidad: "unidad", base: "unidad" },
  unidades: { unidad: "unidad", base: "unidad" },
};

/**
 * Interpreta la cantidad del envase que entrega Open Food Facts.
 * Prefiere los campos numéricos (product_quantity + product_quantity_unit) y si no, el texto ("1 kg", "1,5 L", "6 x 200 g").
 */
export function interpretarCantidad(
  numero: number | string | null | undefined,
  unidadTexto: string | null | undefined,
  texto: string | null | undefined,
): CantidadEnvase | null {
  const desde = (n: number, u: string): CantidadEnvase | null => {
    const def = UNIDADES[u.toLowerCase().replace(/\./g, "")];
    if (!def || !Number.isFinite(n) || n <= 0) return null;
    const cantidad = def.factor ? n * def.factor : n;
    return { cantidad: Math.round(cantidad * 1000) / 1000, unidad: def.unidad, unidadBase: def.base };
  };

  const n = typeof numero === "string" ? Number(numero.replace(",", ".")) : numero;
  if (n != null && unidadTexto) {
    const r = desde(n, unidadTexto);
    if (r) return r;
  }
  if (texto) {
    // "6 x 200 g" → 1200 g
    const multi = texto.match(/(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Z.]+)/);
    if (multi) return desde(Number(multi[1]) * Number(multi[2].replace(",", ".")), multi[3]);
    const simple = texto.match(/(\d+(?:[.,]\d+)?)\s*([a-zA-Z.]+)/);
    if (simple) return desde(Number(simple[1].replace(",", ".")), simple[2]);
  }
  return null;
}
