import { describe, expect, it } from "vitest";
import {
  compraSchema,
  configSchema,
  erroresPorCampo,
  insumoSchema,
  productoSchema,
  recetaSchema,
} from "@shared/validacion";

const errores = (r: { success: boolean; error?: Parameters<typeof erroresPorCampo>[0] }) =>
  r.success ? {} : erroresPorCampo(r.error!);

describe("insumo", () => {
  it("acepta datos válidos y limpia espacios y notas vacías", () => {
    const r = insumoSchema.parse({ nombre: "  Harina  ", categoria: "ingrediente", unidadBase: "g", notas: "" });
    expect(r.nombre).toBe("Harina");
    expect(r.notas).toBeNull();
  });
  it("informa el error en el campo correcto", () => {
    const e = errores(insumoSchema.safeParse({ nombre: "", categoria: "x", unidadBase: "g" }));
    expect(e.nombre).toBe("Ingresa un nombre.");
    expect(e.categoria).toBe("Elige una categoría.");
  });
});

describe("compra", () => {
  const ok = { fecha: "2026-11-28", cantidad: 1, unidad: "kg", valor: 1190, incluyeIva: true };
  it("acepta una compra válida", () => {
    expect(compraSchema.safeParse(ok).success).toBe(true);
  });
  it("rechaza fecha futura, cantidad 0 y valor con decimales", () => {
    expect(errores(compraSchema.safeParse({ ...ok, fecha: "2999-01-01" })).fecha).toMatch(/futura/);
    expect(errores(compraSchema.safeParse({ ...ok, cantidad: 0 })).cantidad).toMatch(/mayor que 0/);
    expect(errores(compraSchema.safeParse({ ...ok, valor: 10.5 })).valor).toMatch(/entero/);
  });
  it("no permite proveedor existente y nuevo a la vez", () => {
    expect(errores(compraSchema.safeParse({ ...ok, proveedorId: 1, proveedorNuevo: "Otro" })).proveedorNuevo).toBeDefined();
  });
});

describe("receta y producto", () => {
  const comp = { tipo: "insumo" as const, refId: 1, cantidad: 100, unidad: "g" };
  it("exige al menos un componente", () => {
    const e = errores(recetaSchema.safeParse({ nombre: "X", rendimientoCantidad: 1, rendimientoUnidad: "unidad", componentes: [] }));
    expect(e.componentes).toMatch(/al menos/);
  });
  it("rechaza componentes repetidos", () => {
    const r = recetaSchema.safeParse({ nombre: "X", rendimientoCantidad: 1, rendimientoUnidad: "unidad", componentes: [comp, comp] });
    expect(errores(r).componentes).toMatch(/repetido/);
  });
  it("producto: margen objetivo hasta 95 %", () => {
    const base = { nombre: "Caja", precioVentaIncluyeIva: true, componentes: [comp] };
    expect(productoSchema.safeParse({ ...base, margenObjetivo: 0.6 }).success).toBe(true);
    expect(errores(productoSchema.safeParse({ ...base, margenObjetivo: 0.99 })).margenObjetivo).toMatch(/95/);
  });
});

describe("configuración", () => {
  it("IVA entre 0 y 50 %", () => {
    expect(configSchema.safeParse({ ivaTasa: 0.19, mostrarConIva: true }).success).toBe(true);
    expect(configSchema.safeParse({ ivaTasa: 0.8, mostrarConIva: true }).success).toBe(false);
  });
});
