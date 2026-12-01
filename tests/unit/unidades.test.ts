import { describe, expect, it } from "vitest";
import { aUnidadBase, unidadesCompatibles, unidadesDeCompra, unidadLabel } from "@shared/unidades";

describe("aUnidadBase", () => {
  it("convierte kg a g y L a ml", () => {
    expect(aUnidadBase(1, "kg", "g")).toBe(1000);
    expect(aUnidadBase(0.25, "kg", "g")).toBe(250);
    expect(aUnidadBase(1.5, "l", "ml")).toBe(1500);
    expect(aUnidadBase(200, "cc", "ml")).toBe(200);
  });

  it("no distingue mayúsculas en la unidad", () => {
    expect(aUnidadBase(1, "KG", "g")).toBe(1000);
    expect(aUnidadBase(2, "L", "ml")).toBe(2000);
  });

  it("deja igual la unidad base", () => {
    expect(aUnidadBase(250, "g", "g")).toBe(250);
    expect(aUnidadBase(30, "unidad", "unidad")).toBe(30);
  });

  it("rechaza unidades incompatibles (null)", () => {
    expect(aUnidadBase(1, "ml", "g")).toBeNull();
    expect(aUnidadBase(1, "g", "unidad")).toBeNull();
    expect(aUnidadBase(1, "kg", "ml")).toBeNull();
  });

  it("usa medidas caseras solo si el insumo las define", () => {
    expect(aUnidadBase(2.5, "taza", "g", { taza: 120 })).toBe(300);
    expect(aUnidadBase(1, "cucharada", "g", { taza: 120 })).toBeNull();
    expect(aUnidadBase(1, "taza", "g")).toBeNull();
  });
});

describe("unidades disponibles", () => {
  it("lista las compatibles con cada unidad base", () => {
    expect(unidadesCompatibles("g")).toEqual(["g", "kg"]);
    expect(unidadesCompatibles("unidad")).toEqual(["unidad"]);
  });

  it("sugiere primero la unidad grande para compras", () => {
    expect(unidadesDeCompra("g")[0]).toBe("kg");
    expect(unidadesDeCompra("ml")[0]).toBe("l");
  });

  it("abrevia para mostrar", () => {
    expect(unidadLabel("l")).toBe("L");
    expect(unidadLabel("unidad")).toBe("u");
    expect(unidadLabel("g")).toBe("g");
  });
});
