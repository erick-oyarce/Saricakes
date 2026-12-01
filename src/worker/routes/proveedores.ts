import { Hono } from "hono";
import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import { proveedorSchema } from "@shared/validacion";
import type { Proveedor } from "@shared/tipos";
import { getDb, schema } from "../db";
import { conflicto, idParam, noEncontrado, validarJson } from "../http";
import type { AppEnv } from "../types";

const { proveedor, compra } = schema;

/** Busca un proveedor por nombre sin distinguir mayúsculas. */
export async function proveedorPorNombre(db: ReturnType<typeof getDb>, nombre: string, excluirId?: number) {
  const cond = sql`lower(${proveedor.nombre}) = lower(${nombre})`;
  return db
    .select({ id: proveedor.id })
    .from(proveedor)
    .where(excluirId ? and(cond, ne(proveedor.id, excluirId)) : cond)
    .get();
}

export const proveedoresRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const db = getDb(c.env.DB);
    const filas: Proveedor[] = await db
      .select({
        id: proveedor.id,
        nombre: proveedor.nombre,
        notas: proveedor.notas,
        compras: count(compra.id),
      })
      .from(proveedor)
      .leftJoin(compra, eq(compra.proveedorId, proveedor.id))
      .groupBy(proveedor.id)
      .orderBy(asc(sql`lower(${proveedor.nombre})`));
    return c.json(filas);
  })

  .post("/", validarJson(proveedorSchema), async (c) => {
    const db = getDb(c.env.DB);
    const datos = c.req.valid("json");
    if (await proveedorPorNombre(db, datos.nombre)) conflicto(`Ya existe un proveedor llamado "${datos.nombre}".`);
    const nuevo = await db.insert(proveedor).values(datos).returning().get();
    return c.json(nuevo, 201);
  })

  .put("/:id", validarJson(proveedorSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const datos = c.req.valid("json");
    if (await proveedorPorNombre(db, datos.nombre, id)) conflicto(`Ya existe un proveedor llamado "${datos.nombre}".`);
    const act = await db
      .update(proveedor)
      .set({ ...datos, actualizadoEn: sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))` })
      .where(eq(proveedor.id, id))
      .returning()
      .get();
    if (!act) noEncontrado("El proveedor");
    return c.json(act);
  })

  // Las compras asociadas quedan "sin proveedor" (FK ON DELETE SET NULL); el front lo advierte antes.
  .delete("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const borrado = await db.delete(proveedor).where(eq(proveedor.id, idParam(c))).returning().get();
    if (!borrado) noEncontrado("El proveedor");
    return c.json({ ok: true });
  });
