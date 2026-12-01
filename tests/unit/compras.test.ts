import { describe, expect, it } from "vitest";
import { compararProveedores, compraMasBarata } from "@shared/compras";

// Ordenadas de la más reciente a la más antigua (como las entrega la API)
const compras = [
  { id: 5, precioBaseNeto: 1.6, proveedorNombre: "Líder" },
  { id: 4, precioBaseNeto: 1.42, proveedorNombre: "Jumbo" },
  { id: 3, precioBaseNeto: 1.3, proveedorNombre: "Líder" }, // más barata histórica, pero no es la última de Líder
  { id: 2, precioBaseNeto: 1.5, proveedorNombre: null },
  { id: 1, precioBaseNeto: 1.8, proveedorNombre: "Feria" },
];

describe("compararProveedores", () => {
  const filas = compararProveedores(compras);

  it("usa el último precio de cada proveedor y omite compras sin proveedor", () => {
    expect(filas.map((f) => [f.proveedor, f.compra.id])).toEqual([
      ["Jumbo", 4],
      ["Líder", 5],
      ["Feria", 1],
    ]);
  });

  it("calcula cuánto más caro es cada uno respecto al más barato", () => {
    expect(filas[0].dif).toBe(0);
    expect(filas[1].dif).toBeCloseTo(1.6 / 1.42 - 1);
    expect(filas[2].dif).toBeCloseTo(1.8 / 1.42 - 1);
  });

  it("sin compras devuelve lista vacía", () => {
    expect(compararProveedores([])).toEqual([]);
  });
});

describe("compraMasBarata", () => {
  it("es la de menor precio en todo el histórico", () => {
    expect(compraMasBarata(compras)).toBe(3);
  });
  it("con menos de 2 compras no marca ninguna", () => {
    expect(compraMasBarata([compras[0]])).toBeNull();
  });
});
