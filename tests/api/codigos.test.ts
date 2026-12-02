// Códigos de barras: consultar, asociar a insumos, conflictos y Open Food Facts.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sesion } from "./cliente";

type Cliente = Awaited<ReturnType<typeof sesion>>;
let c: Cliente;
const id: Record<string, number> = {};

/** EAN-13 válido a partir de 12 dígitos (calcula el verificador). */
function ean13(base12: string) {
  const suma = base12.split("").map(Number).reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return base12 + ((10 - (suma % 10)) % 10);
}
// Prefijo 200–299 = uso interno de tiendas: no colisiona con productos reales de Open Food Facts
const COD_A = ean13(`2${String(Date.now()).slice(-11)}`);
const COD_B = ean13(`2${String(Date.now() + 1).slice(-11)}`);

async function limpiar() {
  for (const i of (await c.get("/insumos")).body.filter((x: { nombre: string }) => x.nombre.startsWith("TEST C ")))
    await c.api("DELETE", `/insumos/${i.id}`);
}

beforeAll(async () => {
  c = await sesion();
  await limpiar();
  for (const nombre of ["TEST C Harina", "TEST C Azúcar"]) {
    const r = await c.api("POST", "/insumos", { nombre, categoria: "ingrediente", unidadBase: "g" });
    id[nombre] = r.body.id;
  }
});
afterAll(async () => {
  await limpiar();
});

describe("códigos de barras", () => {
  it("rechaza códigos con dígito verificador inválido", async () => {
    const malo = COD_A.slice(0, -1) + ((Number(COD_A.at(-1)) + 1) % 10);
    expect((await c.get(`/codigos/${malo}`)).status).toBe(400);
    expect((await c.api("POST", `/insumos/${id["TEST C Harina"]}/codigos`, { codigo: malo })).status).toBe(400);
  });

  it("un código nuevo no está asociado a ningún insumo", async () => {
    const r = await c.get(`/codigos/${COD_A}`);
    expect(r.status).toBe(200);
    expect(r.body.insumo).toBeNull();
  });

  it("asociar un código y luego encontrarlo por él", async () => {
    expect((await c.api("POST", `/insumos/${id["TEST C Harina"]}/codigos`, { codigo: COD_A, descripcion: "Harina 1 kg" })).status).toBe(201);
    const r = await c.get(`/codigos/${COD_A}`);
    expect(r.body.insumo).toMatchObject({ id: id["TEST C Harina"], nombre: "TEST C Harina", unidadBase: "g" });
    expect(r.body.producto).toBeNull(); // ya conocido: no consulta Open Food Facts
    const det = (await c.get(`/insumos/${id["TEST C Harina"]}`)).body;
    expect(det.codigos).toEqual([{ codigo: COD_A, descripcion: "Harina 1 kg" }]);
  });

  it("un insumo puede tener varios códigos; asociar dos veces el mismo no falla", async () => {
    expect((await c.api("POST", `/insumos/${id["TEST C Harina"]}/codigos`, { codigo: COD_B })).status).toBe(201);
    expect((await c.api("POST", `/insumos/${id["TEST C Harina"]}/codigos`, { codigo: COD_B })).status).toBe(200);
    expect((await c.get(`/insumos/${id["TEST C Harina"]}`)).body.codigos).toHaveLength(2);
  });

  it("un código no puede pertenecer a dos insumos", async () => {
    const r = await c.api("POST", `/insumos/${id["TEST C Azúcar"]}/codigos`, { codigo: COD_A });
    expect(r.status).toBe(409);
    expect(r.body.error).toMatch(/TEST C Harina/);
  });

  it("quitar un código", async () => {
    expect((await c.api("DELETE", `/insumos/${id["TEST C Harina"]}/codigos/${COD_B}`)).status).toBe(200);
    expect((await c.get(`/insumos/${id["TEST C Harina"]}`)).body.codigos).toHaveLength(1);
    expect((await c.get(`/codigos/${COD_B}`)).body.insumo).toBeNull();
  });

  it("eliminar el insumo elimina sus códigos", async () => {
    const r = await c.api("POST", "/insumos", { nombre: "TEST C Temporal", categoria: "otro", unidadBase: "unidad" });
    const cod = ean13(`29${String(Date.now()).slice(-10)}`);
    await c.api("POST", `/insumos/${r.body.id}/codigos`, { codigo: cod });
    await c.api("DELETE", `/insumos/${r.body.id}`);
    expect((await c.get(`/codigos/${cod}`)).body.insumo).toBeNull();
  });

  it("producto real: trae nombre y envase desde Open Food Facts (si hay conexión)", async () => {
    const r = await c.get("/codigos/3017620422003");
    expect(r.status).toBe(200);
    if (r.body.sinServicio) return; // sin internet: la API igual responde
    expect(r.body.producto.nombre).toMatch(/nutella/i);
    expect(r.body.producto.envase).toEqual({ cantidad: 400, unidad: "g", unidadBase: "g" });
  });
});
