import { describe, expect, it } from "vitest";
import { cantidad, clp, decimalEditable, fecha, parseDecimal, parseMonto, pct, porcentaje, precioUnitario } from "@/lib/formato";

// Intl puede usar espacio fino/duro: se normaliza para comparar
const n = (s: string) => s.replace(/\s/g, " ");

describe("formatos chilenos", () => {
  it("pesos sin decimales con punto de miles", () => {
    expect(clp(1190)).toBe("$1.190");
    expect(clp(1234567.6)).toBe("$1.234.568");
  });

  it("precio unitario: decimales solo cuando aportan", () => {
    expect(precioUnitario(1190)).toBe("$1.190");
    expect(precioUnitario(11.9)).toBe("$11,90");
    expect(precioUnitario(50)).toBe("$50");
    expect(precioUnitario(0.925)).toBe("$0,925");
  });

  it("fechas dd-mm-aaaa", () => {
    expect(fecha("2026-11-28")).toBe("28-11-2026");
  });

  it("cantidades con unidad abreviada", () => {
    expect(cantidad(1.5, "l")).toBe("1,5 L");
    expect(cantidad(250, "g")).toBe("250 g");
  });

  it("porcentajes", () => {
    expect(n(pct(0.6))).toBe("60 %");
    expect(n(porcentaje(0.082))).toBe("+8,2 %");
    expect(n(porcentaje(-0.1))).toBe("−10 %");
  });
});

describe("lectura de lo que escribe el usuario", () => {
  it("decimales con coma o punto", () => {
    expect(parseDecimal("1,5")).toBe(1.5);
    expect(parseDecimal("1.5")).toBe(1.5);
    expect(parseDecimal(" 250 ")).toBe(250);
    expect(parseDecimal("abc")).toBeNaN();
    expect(parseDecimal("")).toBeNaN();
  });

  it("montos con puntos de miles y signo $", () => {
    expect(parseMonto("1.190")).toBe(1190);
    expect(parseMonto("$ 2.975")).toBe(2975);
    expect(parseMonto("12,5")).toBeNaN();
  });

  it("decimalEditable no agrega separador de miles (evita que 1.000 se lea como 1)", () => {
    expect(decimalEditable(1000)).toBe("1000");
    expect(decimalEditable(1.5)).toBe("1,5");
    expect(parseDecimal(decimalEditable(1000))).toBe(1000);
  });
});
