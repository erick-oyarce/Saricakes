// Flujo completo contra la API real: insumos → compras → recetas → productos.
// Crea sus datos con prefijo "TEST " y los borra al final (también los de corridas interrumpidas).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sesion } from "./cliente";

type Cliente = Awaited<ReturnType<typeof sesion>>;
let c: Cliente;
const IVA = 0.19;
const id: Record<string, number> = {};

async function limpiar() {
  const esTest = (n: string) => n.toUpperCase().startsWith("TEST ");
  for (const p of (await c.get("/productos")).body.filter((x: { nombre: string }) => esTest(x.nombre)))
    await c.api("DELETE", `/productos/${p.id}`);
  // recetas: borrar primero las que usan a otras (reintentos hasta que no quede ninguna)
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const rs = (await c.get("/recetas")).body.filter((x: { nombre: string }) => esTest(x.nombre));
    if (!rs.length) break;
    for (const r of rs) await c.api("DELETE", `/recetas/${r.id}`);
  }
  for (const i of (await c.get("/insumos")).body.filter((x: { nombre: string }) => esTest(x.nombre)))
    await c.api("DELETE", `/insumos/${i.id}`);
  for (const p of (await c.get("/proveedores")).body.filter((x: { nombre: string }) => esTest(x.nombre)))
    await c.api("DELETE", `/proveedores/${p.id}`);
}

beforeAll(async () => {
  c = await sesion();
  await limpiar();
});
afterAll(async () => {
  await limpiar();
});

describe("insumos y compras", () => {
  it("crea insumos", async () => {
    for (const [nombre, categoria, unidadBase] of [
      ["TEST Harina", "ingrediente", "g"],
      ["TEST Mantequilla", "ingrediente", "g"],
      ["TEST Huevo", "ingrediente", "unidad"],
      ["TEST Vainilla", "ingrediente", "ml"],
      ["TEST Caja", "envase", "unidad"],
    ] as const) {
      const r = await c.api("POST", "/insumos", { nombre, categoria, unidadBase });
      expect(r.status).toBe(201);
      id[nombre] = r.body.id;
    }
  });

  it("no permite nombres duplicados sin distinguir mayúsculas ni tildes de mayúsculas", async () => {
    expect((await c.api("POST", "/insumos", { nombre: "test HARINA", categoria: "ingrediente", unidadBase: "g" })).status).toBe(409);
  });

  it("registra compras (crea proveedores al vuelo) y calcula el precio por unidad base", async () => {
    const compra = (insumo: string, fecha: string, cantidad: number, unidad: string, valor: number, prov: string) =>
      c.api("POST", `/insumos/${id[insumo]}/compras`, { fecha, cantidad, unidad, valor, incluyeIva: true, proveedorNuevo: prov });
    expect((await compra("TEST Harina", "2026-11-01", 1, "kg", 1190, "TEST Súper A")).status).toBe(201);
    expect((await compra("TEST Mantequilla", "2026-10-01", 250, "g", 2750, "TEST Súper B")).status).toBe(201);
    expect((await compra("TEST Mantequilla", "2026-11-01", 250, "g", 2975, "TEST Súper A")).status).toBe(201);
    expect((await compra("TEST Huevo", "2026-11-01", 30, "unidad", 5355, "TEST Feria")).status).toBe(201);
    expect((await compra("TEST Caja", "2026-11-01", 10, "unidad", 4165, "TEST Envases")).status).toBe(201);

    const harina = (await c.get(`/insumos/${id["TEST Harina"]}`)).body;
    expect(harina.vigente.precioBaseNeto).toBeCloseTo(1); // $1.190 c/IVA por 1000 g
    const mant = (await c.get(`/insumos/${id["TEST Mantequilla"]}`)).body;
    expect(mant.vigente.precioBaseNeto).toBeCloseTo(10);
    expect(mant.variacion).toBeCloseTo(2975 / 2750 - 1);
  });

  it("rechaza unidad incompatible y fecha futura", async () => {
    const base = { fecha: "2026-11-01", cantidad: 1, valor: 1000, incluyeIva: true };
    expect((await c.api("POST", `/insumos/${id["TEST Harina"]}/compras`, { ...base, unidad: "l" })).status).toBe(400);
    expect((await c.api("POST", `/insumos/${id["TEST Harina"]}/compras`, { ...base, unidad: "kg", fecha: "2999-01-01" })).status).toBe(400);
  });

  it("fijar un precio cambia el vigente; volver a 'última compra' lo restaura", async () => {
    const m = (await c.get(`/insumos/${id["TEST Mantequilla"]}`)).body;
    const antigua = m.compras[1];
    await c.api("PUT", `/insumos/${m.id}/precio-fijado`, { compraId: antigua.id });
    expect((await c.get(`/insumos/${m.id}`)).body.vigente.precioBaseNeto).toBeCloseTo(2750 / 1.19 / 250);
    await c.api("PUT", `/insumos/${m.id}/precio-fijado`, { compraId: null });
    expect((await c.get(`/insumos/${m.id}`)).body.vigente.precioBaseNeto).toBeCloseTo(10);
  });

  it("medidas caseras solo para g/ml", async () => {
    expect((await c.api("PUT", `/insumos/${id["TEST Harina"]}/equivalencias`, { equivalencias: [{ unidad: "taza", cantidadBase: 120 }] })).status).toBe(200);
    expect((await c.api("PUT", `/insumos/${id["TEST Huevo"]}/equivalencias`, { equivalencias: [{ unidad: "taza", cantidadBase: 1 }] })).status).toBe(400);
  });
});

describe("recetas", () => {
  it("crea una sub-receta y una receta que la usa; el costo cuadra", async () => {
    let r = await c.api("POST", "/recetas", {
      nombre: "TEST Glaseado", rendimientoCantidad: 250, rendimientoUnidad: "g",
      componentes: [{ tipo: "insumo", refId: id["TEST Huevo"], cantidad: 1, unidad: "unidad" }, { tipo: "insumo", refId: id["TEST Mantequilla"], cantidad: 100, unidad: "g" }],
    });
    expect(r.status).toBe(201);
    id["TEST Glaseado"] = r.body.id;

    r = await c.api("POST", "/recetas", {
      nombre: "TEST Galleta", rendimientoCantidad: 24, rendimientoUnidad: "unidad",
      componentes: [
        { tipo: "insumo", refId: id["TEST Harina"], cantidad: 2.5, unidad: "taza" }, // 300 g → $300
        { tipo: "insumo", refId: id["TEST Mantequilla"], cantidad: 150, unidad: "g" }, // $1.500
        { tipo: "receta", refId: id["TEST Glaseado"], cantidad: 50, unidad: "g" }, // ($150 + $1.000)/250 × 50 = $230
      ],
    });
    expect(r.status).toBe(201);
    id["TEST Galleta"] = r.body.id;

    const g = (await c.get(`/recetas/${id["TEST Galleta"]}`)).body;
    expect(g.costoLoteNeto).toBeCloseTo(2030);
    expect(g.costoUnitarioNeto).toBeCloseTo(2030 / 24);
    expect(g.incompleto).toBe(false);
  });

  it("impide ciclos y auto-referencias", async () => {
    const base = { nombre: "TEST Glaseado", rendimientoCantidad: 250, rendimientoUnidad: "g" };
    expect((await c.api("PUT", `/recetas/${id["TEST Glaseado"]}`, { ...base, componentes: [{ tipo: "receta", refId: id["TEST Galleta"], cantidad: 1, unidad: "unidad" }] })).status).toBe(400);
    expect((await c.api("PUT", `/recetas/${id["TEST Glaseado"]}`, { ...base, componentes: [{ tipo: "receta", refId: id["TEST Glaseado"], cantidad: 1, unidad: "g" }] })).status).toBe(400);
  });

  it("no se puede eliminar una receta en uso", async () => {
    expect((await c.api("DELETE", `/recetas/${id["TEST Glaseado"]}`)).status).toBe(409);
  });

  it("insumo sin precio deja el costo incompleto y lo propaga", async () => {
    const r = await c.api("PUT", `/recetas/${id["TEST Glaseado"]}`, {
      nombre: "TEST Glaseado", rendimientoCantidad: 250, rendimientoUnidad: "g",
      componentes: [
        { tipo: "insumo", refId: id["TEST Huevo"], cantidad: 1, unidad: "unidad" },
        { tipo: "insumo", refId: id["TEST Mantequilla"], cantidad: 100, unidad: "g" },
        { tipo: "insumo", refId: id["TEST Vainilla"], cantidad: 5, unidad: "ml" },
      ],
    });
    expect(r.status).toBe(200);
    const g = (await c.get(`/recetas/${id["TEST Galleta"]}`)).body;
    expect(g.incompleto).toBe(true);
    expect(g.faltantesNombres.map((f: { nombre: string }) => f.nombre)).toContain("TEST Vainilla");
  });
});

describe("productos", () => {
  it("costo, margen, sugerido y estado", async () => {
    const r = await c.api("POST", "/productos", {
      nombre: "TEST Caja 6", precioVenta: 2975, precioVentaIncluyeIva: true, margenObjetivo: 0.6,
      componentes: [{ tipo: "receta", refId: id["TEST Galleta"], cantidad: 6, unidad: "unidad" }, { tipo: "insumo", refId: id["TEST Caja"], cantidad: 1, unidad: "unidad" }],
    });
    expect(r.status).toBe(201);
    id["TEST Caja 6"] = r.body.id;

    const p = (await c.get(`/productos/${id["TEST Caja 6"]}`)).body;
    const costo = 6 * (2030 / 24) + 4165 / 1.19 / 10; // 507,5 + 350
    expect(p.costoNeto).toBeCloseTo(costo);
    expect(p.analisis.precioVentaNeto).toBeCloseTo(2975 / (1 + IVA));
    expect(p.analisis.margenReal).toBeCloseTo((2500 - costo) / 2500);
    expect(p.analisis.precioSugeridoNeto).toBeCloseTo(costo / 0.4);
    expect(p.analisis.estado).toBe("ok");
  });

  it("un alza de precio se propaga insumo → receta → producto", async () => {
    const antes = (await c.get(`/productos/${id["TEST Caja 6"]}`)).body.costoNeto;
    await c.api("POST", `/insumos/${id["TEST Mantequilla"]}/compras`, { fecha: "2026-11-30", cantidad: 250, unidad: "g", valor: 3570, incluyeIva: true });
    const despues = (await c.get(`/productos/${id["TEST Caja 6"]}`)).body.costoNeto;
    // 150 g por lote + 100/250×50 g vía glaseado = 170 g por lote; +$2/g; 6/24 de lote → +$85
    expect(despues - antes).toBeCloseTo(85);
  });

  it("precio bajo el costo → pérdida y aparece en las alertas de Inicio", async () => {
    await c.api("PUT", `/productos/${id["TEST Caja 6"]}`, {
      nombre: "TEST Caja 6", precioVenta: 500, precioVentaIncluyeIva: true, margenObjetivo: 0.6,
      componentes: [{ tipo: "receta", refId: id["TEST Galleta"], cantidad: 6, unidad: "unidad" }, { tipo: "insumo", refId: id["TEST Caja"], cantidad: 1, unidad: "unidad" }],
    });
    expect((await c.get(`/productos/${id["TEST Caja 6"]}`)).body.analisis.estado).toBe("perdida");
    const resumen = (await c.get("/resumen")).body;
    expect(resumen.productosMargenBajo.some((x: { id: number }) => x.id === id["TEST Caja 6"])).toBe(true);
  });

  it("la exportación incluye todo lo creado", async () => {
    const x = (await c.get("/export")).body;
    expect(x.insumos.some((i: { nombre: string }) => i.nombre === "TEST Harina")).toBe(true);
    expect(x.recetas.find((r: { nombre: string }) => r.nombre === "TEST Galleta").detalle).toHaveLength(3);
    expect(x.productos.some((p: { nombre: string }) => p.nombre === "TEST Caja 6")).toBe(true);
  });
});
