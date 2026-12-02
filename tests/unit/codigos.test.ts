import { describe, expect, it } from "vitest";
import { codigoValido, interpretarCantidad, limpiarCodigo } from "@shared/codigos";

describe("codigoValido (dígito verificador EAN/UPC)", () => {
  it("acepta códigos reales", () => {
    expect(codigoValido("3017620422003")).toBe(true); // EAN-13 (Nutella 400 g)
    expect(codigoValido("96385074")).toBe(true); // EAN-8
    expect(codigoValido("036000291452")).toBe(true); // UPC-A
  });

  it("rechaza un dígito mal tipeado", () => {
    expect(codigoValido("3017620422004")).toBe(false);
    expect(codigoValido("3017620422003".replace("2", "7"))).toBe(false);
  });

  it("rechaza largos inválidos o letras", () => {
    expect(codigoValido("12345")).toBe(false);
    expect(codigoValido("30176204220A3")).toBe(false);
    expect(codigoValido("")).toBe(false);
  });

  it("limpia espacios y saltos de línea del lector", () => {
    expect(limpiarCodigo(" 3017620 422003\n")).toBe("3017620422003");
  });
});

describe("interpretarCantidad (envase según Open Food Facts)", () => {
  it("usa los campos numéricos si existen", () => {
    expect(interpretarCantidad(400, "g", "400 g e")).toEqual({ cantidad: 400, unidad: "g", unidadBase: "g" });
    expect(interpretarCantidad("1", "kg", null)).toEqual({ cantidad: 1, unidad: "kg", unidadBase: "g" });
  });

  it("si no, interpreta el texto (coma decimal, L, cc)", () => {
    expect(interpretarCantidad(null, null, "1,5 L")).toEqual({ cantidad: 1.5, unidad: "l", unidadBase: "ml" });
    expect(interpretarCantidad(null, null, "250 cc")).toEqual({ cantidad: 250, unidad: "ml", unidadBase: "ml" });
    expect(interpretarCantidad(null, null, "1 kg")).toEqual({ cantidad: 1, unidad: "kg", unidadBase: "g" });
  });

  it("multiplica packs (6 x 200 g)", () => {
    expect(interpretarCantidad(null, null, "6 x 200 g")).toEqual({ cantidad: 1200, unidad: "g", unidadBase: "g" });
  });

  it("convierte centilitros a ml", () => {
    expect(interpretarCantidad(33, "cl", null)).toEqual({ cantidad: 330, unidad: "ml", unidadBase: "ml" });
  });

  it("sin datos reconocibles devuelve null", () => {
    expect(interpretarCantidad(null, null, "familiar")).toBeNull();
    expect(interpretarCantidad(null, null, null)).toBeNull();
  });
});
