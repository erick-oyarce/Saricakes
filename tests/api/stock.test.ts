// Stock de insumos: compras suman, producción descuenta (abriendo recetas), conteo/merma ajustan,
// alertas de stock bajo. Datos propios con prefijo "TEST " que se borran al final.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sesion } from "./cliente";

type Cliente = Awaited<ReturnType<typeof sesion>>;
let c: Cliente;
const id: Record<string, number> = {};
const hoy = new Date().toISOString().slice(0, 10);
const stock = async (nombre: string) => (await c.get(`/insumos/${id[nombre]}`)).body.stock as number;

async function limpiar() {
  const esTest = (n: string) => n.toUpperCase().startsWith("TEST ");
  for (const p of (await c.get("/produccion")).body.filter((x: { productoNombre: string }) => esTest(x.productoNombre)))
    await c.api("DELETE", `/produccion/${p.id}`);
  for (const p of (await c.get("/productos")).body.filter((x: { nombre: string }) => esTest(x.nombre)))
    await c.api("DELETE", `/productos/${p.id}`);
  for (let v = 0; v < 5; v++) {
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
  for (const [nombre, unidadBase, stockMinimo] of [
    ["TEST S Harina", "g", 500],
    ["TEST S Huevo", "unidad", 6],
    ["TEST S Caja", "unidad", null],
  ] as const) {
    const r = await c.api("POST", "/insumos", { nombre, categoria: "ingrediente", unidadBase, stockMinimo });
    expect(r.status).toBe(201);
    id[nombre] = r.body.id;
  }
  let r = await c.api("POST", "/recetas", {
    nombre: "TEST S Galleta", rendimientoCantidad: 24, rendimientoUnidad: "unidad",
    componentes: [
      { tipo: "insumo", refId: id["TEST S Harina"], cantidad: 300, unidad: "g" },
      { tipo: "insumo", refId: id["TEST S Huevo"], cantidad: 2, unidad: "unidad" },
    ],
  });
  id["TEST S Galleta"] = r.body.id;
  r = await c.api("POST", "/productos", {
    nombre: "TEST S Caja 6", precioVentaIncluyeIva: true,
    componentes: [
      { tipo: "receta", refId: id["TEST S Galleta"], cantidad: 6, unidad: "unidad" },
      { tipo: "insumo", refId: id["TEST S Caja"], cantidad: 1, unidad: "unidad" },
    ],
  });
  id["TEST S Caja 6"] = r.body.id;
});
afterAll(async () => {
  await limpiar();
});

describe("stock", () => {
  it("parte en cero y sin control", async () => {
    const h = (await c.get(`/insumos/${id["TEST S Harina"]}`)).body;
    expect(h.stock).toBe(0);
    expect(h.stockControlado).toBe(false);
    expect(h.stockMinimo).toBe(500);
  });

  it("una compra suma su cantidad en unidad base", async () => {
    const r = await c.api("POST", `/insumos/${id["TEST S Harina"]}/compras`, {
      fecha: hoy, cantidad: 1, unidad: "kg", valor: 1190, incluyeIva: true,
    });
    id.compraHarina = r.body.id;
    expect(await stock("TEST S Harina")).toBe(1000);
  });

  it("un conteo deja el stock en lo que realmente hay", async () => {
    await c.api("POST", `/insumos/${id["TEST S Huevo"]}/ajuste`, { modo: "conteo", cantidad: 30, fecha: hoy });
    expect(await stock("TEST S Huevo")).toBe(30);
    await c.api("POST", `/insumos/${id["TEST S Huevo"]}/ajuste`, { modo: "conteo", cantidad: 24, fecha: hoy });
    expect(await stock("TEST S Huevo")).toBe(24);
  });

  it("la simulación muestra qué descontaría producir, sin guardar", async () => {
    const r = await c.api("POST", "/produccion/simular", { productoId: id["TEST S Caja 6"], cantidad: 4 });
    const porNombre = Object.fromEntries(r.body.consumo.map((x: { nombre: string }) => [x.nombre, x]));
    expect(porNombre["TEST S Harina"].cantidad).toBeCloseTo(300); // 4 cajas × 6 galletas × 300 g / 24
    expect(porNombre["TEST S Huevo"].cantidad).toBeCloseTo(2);
    expect(porNombre["TEST S Caja"].cantidad).toBe(4);
    expect(porNombre["TEST S Caja"].estadoDespues).toBe("agotado"); // no había cajas registradas
    expect(await stock("TEST S Harina")).toBe(1000);
  });

  it("registrar producción descuenta todo (abriendo la receta)", async () => {
    const r = await c.api("POST", "/produccion", { productoId: id["TEST S Caja 6"], cantidad: 4, fecha: hoy });
    expect(r.status).toBe(201);
    id.produccion = r.body.id;
    expect(await stock("TEST S Harina")).toBeCloseTo(700);
    expect(await stock("TEST S Huevo")).toBeCloseTo(22);
    expect(await stock("TEST S Caja")).toBe(-4);
  });

  it("la merma resta y activa el aviso de stock bajo en Inicio", async () => {
    await c.api("POST", `/insumos/${id["TEST S Harina"]}/ajuste`, { modo: "merma", cantidad: 250, fecha: hoy, notas: "se mojó" });
    expect(await stock("TEST S Harina")).toBeCloseTo(450);
    const resumen = (await c.get("/resumen")).body;
    const aviso = resumen.insumosStockBajo.find((x: { id: number }) => x.id === id["TEST S Harina"]);
    expect(aviso).toMatchObject({ stock: 450, stockMinimo: 500 });
    // la caja no tiene mínimo definido: no avisa aunque esté en negativo
    expect(resumen.insumosStockBajo.some((x: { id: number }) => x.id === id["TEST S Caja"])).toBe(false);
  });

  it("deshacer la producción devuelve el stock", async () => {
    expect((await c.api("DELETE", `/produccion/${id.produccion}`)).status).toBe(200);
    expect(await stock("TEST S Harina")).toBeCloseTo(750);
    expect(await stock("TEST S Huevo")).toBe(24);
    expect(await stock("TEST S Caja")).toBe(0);
  });

  it("editar o borrar una compra ajusta su entrada de stock", async () => {
    await c.api("PUT", `/compras/${id.compraHarina}`, { fecha: hoy, cantidad: 2, unidad: "kg", valor: 2380, incluyeIva: true });
    expect(await stock("TEST S Harina")).toBeCloseTo(1750);
    await c.api("DELETE", `/compras/${id.compraHarina}`);
    expect(await stock("TEST S Harina")).toBeCloseTo(-250);
  });

  it("solo se pueden borrar a mano los ajustes (conteo/merma)", async () => {
    const movs = (await c.get(`/insumos/${id["TEST S Harina"]}`)).body.movimientos;
    const merma = movs.find((m: { tipo: string }) => m.tipo === "merma");
    expect((await c.api("DELETE", `/insumos/${id["TEST S Harina"]}/movimientos/${merma.id}`)).status).toBe(200);
    expect(await stock("TEST S Harina")).toBeCloseTo(0);
  });

  it("no se puede cambiar la unidad base de un insumo con stock registrado", async () => {
    const r = await c.api("PUT", `/insumos/${id["TEST S Huevo"]}`, { nombre: "TEST S Huevo", categoria: "ingrediente", unidadBase: "g" });
    expect(r.status).toBe(409);
  });

  it("valida producción y ajustes", async () => {
    expect((await c.api("POST", "/produccion", { productoId: id["TEST S Caja 6"], cantidad: 0, fecha: hoy })).status).toBe(400);
    expect((await c.api("POST", "/produccion", { productoId: 999999, cantidad: 1, fecha: hoy })).status).toBe(404);
    expect((await c.api("POST", `/insumos/${id["TEST S Huevo"]}/ajuste`, { modo: "merma", cantidad: 0, fecha: hoy })).status).toBe(400);
    expect((await c.api("POST", `/insumos/${id["TEST S Huevo"]}/ajuste`, { modo: "conteo", cantidad: 5, fecha: "2999-01-01" })).status).toBe(400);
  });
});
