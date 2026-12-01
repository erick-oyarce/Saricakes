import { describe, expect, it } from "vitest";
import { despiezar, estadoStock, requiereAviso } from "@shared/stock";
import type { Componente } from "@shared/costos";
import type { UnidadBase } from "@shared/unidades";

const insumos: Record<number, { nombre: string; unidadBase: UnidadBase; equivalencias: Record<string, number> }> = {
  1: { nombre: "Harina", unidadBase: "g", equivalencias: { taza: 120 } },
  2: { nombre: "Mantequilla", unidadBase: "g", equivalencias: {} },
  3: { nombre: "Huevo", unidadBase: "unidad", equivalencias: {} },
  4: { nombre: "Caja", unidadBase: "unidad", equivalencias: {} },
};
const i = (refId: number, cantidad: number, unidad: string): Componente => ({ tipo: "insumo", refId, cantidad, unidad });
const r = (refId: number, cantidad: number, unidad: string): Componente => ({ tipo: "receta", refId, cantidad, unidad });

const recetas: Record<number, { nombre: string; rendimientoCantidad: number; rendimientoUnidad: UnidadBase; componentes: Componente[] }> = {
  // Glaseado: rinde 250 g con 1 huevo y 100 g de mantequilla
  10: { nombre: "Glaseado", rendimientoCantidad: 250, rendimientoUnidad: "g", componentes: [i(3, 1, "unidad"), i(2, 100, "g")] },
  // Galleta: rinde 24 con 2,5 tazas de harina (300 g), 150 g de mantequilla y 50 g de glaseado
  11: { nombre: "Galleta", rendimientoCantidad: 24, rendimientoUnidad: "unidad", componentes: [i(1, 2.5, "taza"), i(2, 150, "g"), r(10, 50, "g")] },
  // Ciclo artificial
  20: { nombre: "A", rendimientoCantidad: 1, rendimientoUnidad: "unidad", componentes: [r(21, 1, "unidad")] },
  21: { nombre: "B", rendimientoCantidad: 1, rendimientoUnidad: "unidad", componentes: [r(20, 1, "unidad"), i(4, 1, "unidad")] },
};
const fuentes = { insumo: (id: number) => insumos[id], receta: (id: number) => recetas[id] };

describe("despiezar", () => {
  it("abre recetas y sub-recetas proporcionalmente (10 cajas de 6 galletas)", () => {
    const caja: Componente[] = [r(11, 6, "unidad"), i(4, 1, "unidad")];
    const { consumo, problemas } = despiezar(caja, 10, fuentes);
    // 60 galletas = 2,5 lotes de 24
    expect(consumo.get(1)).toBeCloseTo(2.5 * 300); // harina (tazas convertidas a gramos)
    expect(consumo.get(2)).toBeCloseTo(2.5 * (150 + (50 / 250) * 100)); // mantequilla directa + vía glaseado
    expect(consumo.get(3)).toBeCloseTo(2.5 * (50 / 250) * 1); // huevo vía glaseado
    expect(consumo.get(4)).toBe(10); // cajas
    expect(problemas).toEqual([]);
  });

  it("acumula el mismo insumo que aparece en varios niveles", () => {
    const { consumo } = despiezar([r(10, 250, "g"), i(2, 10, "g")], 1, fuentes);
    expect(consumo.get(2)).toBeCloseTo(110);
  });

  it("informa unidades incompatibles y ciclos sin romper el resto", () => {
    const { consumo, problemas } = despiezar([i(3, 50, "g"), r(20, 1, "unidad")], 1, fuentes);
    expect(problemas.map((p) => p.motivo).sort()).toEqual(["ciclo", "unidad"]);
    expect(consumo.get(4)).toBe(1); // la caja de B igual se cuenta
  });
});

describe("estado del stock", () => {
  it("con mínimo: ok, bajo o agotado", () => {
    expect(estadoStock(600, 500)).toBe("ok");
    expect(estadoStock(450, 500)).toBe("bajo");
    expect(estadoStock(0, 500)).toBe("agotado");
    expect(estadoStock(-4, 500)).toBe("agotado");
  });

  it("sin mínimo: no avisa salvo que se haya agotado", () => {
    expect(estadoStock(10, null)).toBe("sin-minimo");
    expect(estadoStock(0, null)).toBe("agotado");
  });

  it("el aviso de Inicio solo aplica a insumos con mínimo definido", () => {
    expect(requiereAviso(450, 500)).toBe(true);
    expect(requiereAviso(0, 500)).toBe(true);
    expect(requiereAviso(600, 500)).toBe(false);
    expect(requiereAviso(-10, null)).toBe(false);
  });
});
