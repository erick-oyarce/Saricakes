// Formatos chilenos (doc/05-diseno-ui.md › Tipografía).
import { unidadLabel } from "@shared/unidades";

const clpFmt = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

/** $1.190 */
export function clp(n: number): string {
  return clpFmt.format(Math.round(n));
}

const precioFmt = [0, 2, 3].map(
  (dec) =>
    new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }),
);

/** Precio unitario con decimales según magnitud: $1.190 · $11,90 · $0,925 · $50 (sin ",00" si es entero) */
export function precioUnitario(n: number): string {
  const entero = Math.abs(n - Math.round(n)) < 0.005;
  return precioFmt[n >= 100 || (n >= 1 && entero) ? 0 : n >= 1 ? 1 : 2].format(n);
}

const numFmt = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 3 });

/** 1,5 L · 250 g · 30 u */
export function cantidad(n: number, unidad: string): string {
  return `${numFmt.format(n)} ${unidadLabel(unidad)}`;
}

/**
 * Stock legible en la unidad más cómoda: 1750 g → "1,75 kg"; 450 g → "450 g"; 2500 ml → "2,5 L"; 24 → "24 u".
 * Redondea para no mostrar restos como 699,9999 g.
 */
export function stockLegible(n: number, unidadBase: string): string {
  const fmt = (v: number, dec: number) => new Intl.NumberFormat("es-CL", { maximumFractionDigits: dec }).format(v);
  if (unidadBase === "g" && Math.abs(n) >= 1000) return `${fmt(n / 1000, 2)} kg`;
  if (unidadBase === "ml" && Math.abs(n) >= 1000) return `${fmt(n / 1000, 2)} L`;
  return `${fmt(n, unidadBase === "unidad" ? 1 : 0)} ${unidadLabel(unidadBase)}`;
}

export function numero(n: number): string {
  return numFmt.format(n);
}

/** "2026-11-28" → "28-11-2026" */
export function fecha(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}-${m}-${a}`;
}

/** +8 % · −3,5 % */
export function porcentaje(v: number): string {
  const abs = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(Math.abs(v * 100));
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${abs} %`;
}

/** 66 % · 12,5 % (sin signo) */
export function pct(v: number): string {
  return `${new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(v * 100)} %`;
}

/** Fecha de hoy (local) en formato YYYY-MM-DD. */
export function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Número para precargar un input editable, sin separador de miles: 1000 → "1000", 1.5 → "1,5". */
export function decimalEditable(n: number): string {
  return String(n).replace(".", ",");
}

/** Interpreta un decimal escrito a la chilena ("1,5" o "1.5"). NaN si no es válido. */
export function parseDecimal(texto: string): number {
  const t = texto.trim().replace(/\s/g, "").replace(",", ".");
  return t === "" || !/^\d*\.?\d*$/.test(t) ? NaN : Number(t);
}

/** Interpreta un monto en pesos ("1.190", "$1190"). NaN si no es válido. */
export function parseMonto(texto: string): number {
  const t = texto.replace(/[$\s.]/g, "");
  return t === "" || !/^\d+$/.test(t) ? NaN : Number(t);
}
