import { describe, expect, it } from "vitest";
import {
  analizarPrecio,
  paraMostrar,
  precioBaseNeto,
  redondearPrecio,
  valorNeto,
  variacion,
} from "@shared/precios";

const IVA = 0.19;

describe("IVA", () => {
  it("quita el IVA solo si el valor lo incluye", () => {
    expect(valorNeto(1190, true, IVA)).toBeCloseTo(1000);
    expect(valorNeto(1000, false, IVA)).toBe(1000);
  });

  it("agrega el IVA solo al mostrar con IVA", () => {
    expect(paraMostrar(1000, IVA, true)).toBeCloseTo(1190);
    expect(paraMostrar(1000, IVA, false)).toBe(1000);
  });
});

describe("precioBaseNeto (ejemplo de doc/03-modelo-datos.md)", () => {
  it("harina: 1 kg a $1.190 con IVA → $1 neto por gramo", () => {
    expect(precioBaseNeto({ valor: 1190, incluyeIva: true, cantidadBase: 1000 }, IVA)).toBeCloseTo(1);
  });
  it("mantequilla: 250 g a $2.975 con IVA → $10 neto por gramo", () => {
    expect(precioBaseNeto({ valor: 2975, incluyeIva: true, cantidadBase: 250 }, IVA)).toBeCloseTo(10);
  });
});

describe("variacion", () => {
  it("calcula el cambio porcentual", () => {
    expect(variacion(110, 100)).toBeCloseTo(0.1);
    expect(variacion(90, 100)).toBeCloseTo(-0.1);
  });
  it("sin base de comparación devuelve null", () => {
    expect(variacion(100, null)).toBeNull();
    expect(variacion(100, undefined)).toBeNull();
    expect(variacion(100, 0)).toBeNull();
  });
});

describe("redondearPrecio", () => {
  it("redondea hacia arriba a múltiplos de $10", () => {
    expect(redondearPrecio(2483)).toBe(2490);
    expect(redondearPrecio(2490)).toBe(2490);
    expect(redondearPrecio(2490.01)).toBe(2500);
  });
});

describe("analizarPrecio", () => {
  const base = { costoNeto: 1000, precioVentaIncluyeIva: true, margenObjetivo: 0.6 };

  it("caja de ejemplo: costo $1.000, precio $2.975 con IVA → margen 60 %, estado ok", () => {
    const a = analizarPrecio({ ...base, precioVenta: 2975 }, IVA);
    expect(a.precioVentaNeto).toBeCloseTo(2500);
    expect(a.gananciaNeto).toBeCloseTo(1500);
    expect(a.margenReal).toBeCloseTo(0.6);
    expect(a.estado).toBe("ok");
  });

  it("precio sugerido = costo / (1 − margen)", () => {
    expect(analizarPrecio({ ...base, precioVenta: null }, IVA).precioSugeridoNeto).toBeCloseTo(2500);
  });

  it("margen bajo el objetivo → bajo", () => {
    expect(analizarPrecio({ ...base, precioVenta: 2000 }, IVA).estado).toBe("bajo");
  });

  it("precio bajo el costo → pérdida", () => {
    const a = analizarPrecio({ ...base, precioVenta: 1000 }, IVA);
    expect(a.gananciaNeto).toBeLessThan(0);
    expect(a.estado).toBe("perdida");
  });

  it("sin precio de venta → sin-precio; sin objetivo → sin-objetivo", () => {
    expect(analizarPrecio({ ...base, precioVenta: null }, IVA).estado).toBe("sin-precio");
    expect(analizarPrecio({ ...base, precioVenta: 5000, margenObjetivo: null }, IVA).estado).toBe("sin-objetivo");
  });

  it("precio sin IVA se usa tal cual", () => {
    const a = analizarPrecio({ ...base, precioVenta: 2500, precioVentaIncluyeIva: false }, IVA);
    expect(a.precioVentaNeto).toBe(2500);
    expect(a.margenReal).toBeCloseTo(0.6);
  });
});
