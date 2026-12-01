import { describe, expect, it } from "vitest";
import {
  crearCalculadora,
  detectarCiclo,
  type Componente,
  type InsumoParaCosto,
  type RecetaParaCosto,
} from "@shared/costos";

// Datos del ejemplo de doc/03-modelo-datos.md (precios netos por unidad base)
const insumos: Record<number, InsumoParaCosto> = {
  1: { nombre: "Harina", unidadBase: "g", precioBaseNeto: 1, equivalencias: { taza: 120 } },
  2: { nombre: "Mantequilla", unidadBase: "g", precioBaseNeto: 10, equivalencias: {} },
  3: { nombre: "Huevo", unidadBase: "unidad", precioBaseNeto: 150, equivalencias: {} },
  4: { nombre: "Vainilla", unidadBase: "ml", precioBaseNeto: null, equivalencias: {} },
  5: { nombre: "Caja", unidadBase: "unidad", precioBaseNeto: 350, equivalencias: {} },
};

const i = (refId: number, cantidad: number, unidad: string): Componente => ({ tipo: "insumo", refId, cantidad, unidad });
const r = (refId: number, cantidad: number, unidad: string): Componente => ({ tipo: "receta", refId, cantidad, unidad });

function calculadora(recetas: Record<number, RecetaParaCosto>) {
  return crearCalculadora({ insumo: (id) => insumos[id], receta: (id) => recetas[id] });
}

describe("costo de recetas", () => {
  const recetas: Record<number, RecetaParaCosto> = {
    // Galleta: 300 g harina ($300) + 150 g mantequilla ($1.500) + 1 huevo ($150) = $1.950 / 24
    10: { nombre: "Galleta", rendimientoCantidad: 24, rendimientoUnidad: "unidad", componentes: [i(1, 300, "g"), i(2, 150, "g"), i(3, 1, "unidad")] },
    // Glaseado: 1 huevo ($150) + 100 g mantequilla ($1.000) = $1.150, rinde 250 g → $4,60/g
    11: { nombre: "Glaseado", rendimientoCantidad: 250, rendimientoUnidad: "g", componentes: [i(3, 1, "unidad"), i(2, 100, "g")] },
    // Galleta decorada: usa 0,3 kg de harina (conversión) y 50 g de glaseado (sub-receta)
    12: { nombre: "Galleta decorada", rendimientoCantidad: 10, rendimientoUnidad: "unidad", componentes: [i(1, 0.3, "kg"), r(11, 50, "g")] },
  };
  const calc = calculadora(recetas);

  it("suma componentes y divide por el rendimiento", () => {
    const c = calc.costoReceta(10)!;
    expect(c.totalNeto).toBeCloseTo(1950);
    expect(c.unitarioNeto).toBeCloseTo(1950 / 24);
    expect(c.incompleto).toBe(false);
  });

  it("convierte unidades (kg → g) y costea sub-recetas por su rendimiento", () => {
    const c = calc.costoReceta(12)!;
    // 300 g harina = $300; 50 g glaseado × $4,60 = $230
    expect(c.componentes[0].costoNeto).toBeCloseTo(300);
    expect(c.componentes[1].costoNeto).toBeCloseTo(230);
    expect(c.totalNeto).toBeCloseTo(530);
  });

  it("usa medidas caseras definidas en el insumo", () => {
    const t = calc.costoComponentes([i(1, 2.5, "taza")]);
    expect(t.totalNeto).toBeCloseTo(300); // 2,5 × 120 g × $1
  });

  it("marca unidad incompatible sin romper el resto", () => {
    const t = calc.costoComponentes([i(3, 50, "g"), i(2, 10, "g")]);
    expect(t.componentes[0]).toMatchObject({ costoNeto: null, problema: "unidad" });
    expect(t.totalNeto).toBeCloseTo(100);
    expect(t.incompleto).toBe(true);
  });

  it("componente inexistente → no-existe", () => {
    expect(calc.costoComponentes([i(999, 1, "g")]).componentes[0].problema).toBe("no-existe");
  });
});

describe("insumos sin precio", () => {
  const recetas: Record<number, RecetaParaCosto> = {
    20: { nombre: "Crema", rendimientoCantidad: 100, rendimientoUnidad: "g", componentes: [i(2, 50, "g"), i(4, 5, "ml")] },
    21: { nombre: "Torta", rendimientoCantidad: 1, rendimientoUnidad: "unidad", componentes: [r(20, 100, "g"), i(3, 2, "unidad")] },
  };
  const calc = calculadora(recetas);

  it("suma lo conocido y marca incompleto con el faltante", () => {
    const c = calc.costoReceta(20)!;
    expect(c.totalNeto).toBeCloseTo(500);
    expect(c.incompleto).toBe(true);
    expect(c.faltantes).toEqual([4]);
  });

  it("propaga el faltante hacia la receta que usa la sub-receta", () => {
    const c = calc.costoReceta(21)!;
    expect(c.incompleto).toBe(true);
    expect(c.faltantes).toContain(4);
  });
});

describe("ciclos", () => {
  it("una receta que se usa a sí misma (directa o indirecta) no se puede costear", () => {
    const calc = calculadora({
      30: { nombre: "A", rendimientoCantidad: 1, rendimientoUnidad: "unidad", componentes: [r(31, 1, "unidad")] },
      31: { nombre: "B", rendimientoCantidad: 1, rendimientoUnidad: "unidad", componentes: [r(30, 1, "unidad")] },
    });
    const c = calc.costoReceta(30)!;
    expect(c.incompleto).toBe(true);
    expect(c.componentes[0].costoNeto).not.toBeNull(); // B se calcula…
    expect(calc.costoReceta(31)!.componentes[0].problema).toBe("ciclo"); // …pero B → A detecta el ciclo
  });

  it("detectarCiclo encuentra caminos indirectos", () => {
    const usa: Record<number, number[]> = { 1: [2], 2: [3], 3: [] };
    const sub = (id: number) => usa[id] ?? [];
    expect(detectarCiclo(3, [1], sub)).toBe(1); // 3 usaría 1, y 1 → 2 → 3
    expect(detectarCiclo(3, [3], sub)).toBe(3); // auto-referencia
    expect(detectarCiclo(1, [3], sub)).toBeNull();
    expect(detectarCiclo(null, [1, 2], sub)).toBeNull(); // receta nueva: nadie la usa
  });
});

describe("productos (lista de componentes)", () => {
  const calc = calculadora({
    10: { nombre: "Galleta", rendimientoCantidad: 24, rendimientoUnidad: "unidad", precalculado: { unitarioNeto: 100, incompleto: false, faltantes: [] } },
  });

  it("caja de 6 galletas + caja = $950", () => {
    const t = calc.costoComponentes([r(10, 6, "unidad"), i(5, 1, "unidad")]);
    expect(t.totalNeto).toBeCloseTo(950);
    expect(t.incompleto).toBe(false);
  });

  it("acepta recetas con costo precalculado (lo usa el editor del front)", () => {
    expect(calc.costoReceta(10)!.totalNeto).toBeCloseTo(2400);
  });
});
