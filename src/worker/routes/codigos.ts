import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { codigoValido, interpretarCantidad, limpiarCodigo } from "@shared/codigos";
import type { ConsultaCodigo } from "@shared/tipos";
import { codigoSchema } from "@shared/validacion";
import { getDb, schema } from "../db";
import { conflicto, idParam, noEncontrado, solicitudInvalida, validarJson } from "../http";
import type { AppEnv } from "../types";

const { codigoBarras, insumo } = schema;

/** Open Food Facts pide identificar la app en el User-Agent (sin datos personales). */
const USER_AGENT = "SaricakesCostos/1.0 (proyecto academico)";
const CAMPOS = "product_name,product_name_es,brands,quantity,product_quantity,product_quantity_unit,image_front_small_url";

type RespuestaOFF = {
  status: number;
  product?: {
    product_name?: string;
    product_name_es?: string;
    brands?: string;
    quantity?: string;
    product_quantity?: number | string;
    product_quantity_unit?: string;
    image_front_small_url?: string;
  };
};

/** Consulta Open Food Facts (base abierta y gratuita de productos). null = no lo conoce. */
async function buscarEnOpenFoodFacts(codigo: string): Promise<ConsultaCodigo["producto"]> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${codigo}.json?fields=${CAMPOS}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok && r.status !== 404) throw new Error(`Open Food Facts respondió ${r.status}`);
  const j = (await r.json()) as RespuestaOFF;
  const p = j.status === 1 ? j.product : undefined;
  const nombre = (p?.product_name_es || p?.product_name || "").trim();
  if (!p || !nombre) return null;
  const marca = p.brands?.split(",")[0]?.trim() || null;
  return {
    nombre,
    marca,
    envase: interpretarCantidad(p.product_quantity ?? null, p.product_quantity_unit ?? null, p.quantity ?? null),
    imagen: p.image_front_small_url ?? null,
  };
}

/** /api/codigos/:codigo — ¿a qué insumo corresponde? Si es nuevo, qué producto es según Open Food Facts. */
export const codigosRoutes = new Hono<AppEnv>().get("/:codigo", async (c) => {
  const codigo = limpiarCodigo(c.req.param("codigo"));
  if (!codigoValido(codigo)) solicitudInvalida("El código no es válido. Revisa que esté completo (8, 12, 13 o 14 dígitos).");

  const db = getDb(c.env.DB);
  const asociado = await db
    .select({ id: insumo.id, nombre: insumo.nombre, unidadBase: insumo.unidadBase })
    .from(codigoBarras)
    .innerJoin(insumo, eq(insumo.id, codigoBarras.insumoId))
    .where(eq(codigoBarras.codigo, codigo))
    .get();

  const res: ConsultaCodigo = { codigo, insumo: asociado ?? null, producto: null, sinServicio: false };
  if (!asociado) {
    try {
      res.producto = await buscarEnOpenFoodFacts(codigo);
    } catch (e) {
      console.error("Open Food Facts:", e);
      res.sinServicio = true;
    }
  }
  return c.json(res);
});

/** Rutas bajo /api/insumos/:id/codigos */
export const codigosInsumoRoutes = new Hono<AppEnv>()
  .post("/:id/codigos", validarJson(codigoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const { codigo, descripcion } = c.req.valid("json");
    const i = await db.select({ id: insumo.id }).from(insumo).where(eq(insumo.id, id)).get();
    if (!i) noEncontrado("El insumo");

    const existente = await db
      .select({ insumoId: codigoBarras.insumoId, nombre: insumo.nombre })
      .from(codigoBarras)
      .innerJoin(insumo, eq(insumo.id, codigoBarras.insumoId))
      .where(eq(codigoBarras.codigo, codigo))
      .get();
    if (existente && existente.insumoId !== id) conflicto(`Ese código ya está asociado a "${existente.nombre}".`);
    if (!existente) await db.insert(codigoBarras).values({ codigo, insumoId: id, descripcion: descripcion ?? null });
    return c.json({ codigo }, existente ? 200 : 201);
  })

  .delete("/:id/codigos/:codigo", async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const codigo = limpiarCodigo(c.req.param("codigo"));
    const borrado = await db
      .delete(codigoBarras)
      .where(and(eq(codigoBarras.codigo, codigo), eq(codigoBarras.insumoId, id)))
      .returning({ codigo: codigoBarras.codigo })
      .get();
    if (!borrado) noEncontrado("El código");
    return c.json({ ok: true });
  });
