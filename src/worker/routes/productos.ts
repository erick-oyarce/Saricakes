import { Hono } from "hono";
import { asc, eq, sql } from "drizzle-orm";
import { analizarPrecio } from "@shared/precios";
import type { Componente } from "@shared/costos";
import { activoSchema, productoSchema } from "@shared/validacion";
import type { ProductoDetalle, ProductoResumen } from "@shared/tipos";
import { getDb, schema, type Db } from "../db";
import { conflicto, idParam, noEncontrado, validarJson } from "../http";
import { buscarPorNombre } from "../nombres";
import {
  cargarContexto,
  detallarComponentes,
  nombresFaltantes,
  validarComponentes,
  type Contexto,
} from "../servicios/costos";
import type { AppEnv } from "../types";

const { producto, productoItem } = schema;
const AHORA = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

type ProductoCargado = typeof producto.$inferSelect & { componentes: Componente[] };

export async function cargarProductos(db: Db, soloId?: number): Promise<ProductoCargado[]> {
  const [filas, items] = await Promise.all([
    soloId ? db.select().from(producto).where(eq(producto.id, soloId)) : db.select().from(producto),
    (soloId
      ? db.select().from(productoItem).where(eq(productoItem.productoId, soloId))
      : db.select().from(productoItem)
    ).orderBy(asc(productoItem.productoId), asc(productoItem.orden), asc(productoItem.id)),
  ]);
  const m = new Map<number, ProductoCargado>(filas.map((p) => [p.id, { ...p, componentes: [] }]));
  for (const it of items) {
    m.get(it.productoId)?.componentes.push({
      tipo: it.insumoId != null ? "insumo" : "receta",
      refId: (it.insumoId ?? it.recetaId)!,
      cantidad: it.cantidad,
      unidad: it.unidad,
    });
  }
  return [...m.values()];
}

function resumen(ctx: Contexto, p: ProductoCargado) {
  const costo = ctx.calc.costoComponentes(p.componentes);
  const res: ProductoResumen = {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    activo: p.activo,
    componentes: p.componentes.length,
    precioVenta: p.precioVenta,
    precioVentaIncluyeIva: p.precioVentaIncluyeIva,
    margenObjetivo: p.margenObjetivo,
    costoNeto: costo.totalNeto,
    incompleto: costo.incompleto,
    faltantes: costo.faltantes,
    analisis: analizarPrecio(
      {
        costoNeto: costo.totalNeto,
        precioVenta: p.precioVenta,
        precioVentaIncluyeIva: p.precioVentaIncluyeIva,
        margenObjetivo: p.margenObjetivo,
      },
      ctx.config.ivaTasa,
    ),
  };
  return { res, costo };
}

/** Resumen de todos los productos (lo usa también /resumen para las alertas de margen). */
export async function listarProductos(db: Db, ctx: Contexto): Promise<ProductoResumen[]> {
  const lista = (await cargarProductos(db)).map((p) => resumen(ctx, p).res);
  return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

const filasItems = (productoId: number, componentes: Componente[]) =>
  componentes.map((c, orden) => ({
    productoId,
    insumoId: c.tipo === "insumo" ? c.refId : null,
    recetaId: c.tipo === "receta" ? c.refId : null,
    cantidad: c.cantidad,
    unidad: c.unidad.toLowerCase(),
    orden,
  }));

export const productosRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const db = getDb(c.env.DB);
    const ctx = await cargarContexto(db, c.env.DB);
    return c.json(await listarProductos(db, ctx));
  })

  .get("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const [ctx, [p]] = await Promise.all([cargarContexto(db, c.env.DB), cargarProductos(db, id)]);
    if (!p) noEncontrado("El producto");
    const { res, costo } = resumen(ctx, p);
    const detalle: ProductoDetalle = {
      ...res,
      detalle: detallarComponentes(ctx, p.componentes, costo),
      faltantesNombres: nombresFaltantes(ctx, costo.faltantes),
    };
    return c.json(detalle);
  })

  .post("/", validarJson(productoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const datos = c.req.valid("json");
    if (await buscarPorNombre(db, producto, datos.nombre)) conflicto(`Ya existe un producto llamado "${datos.nombre}".`);

    const ctx = await cargarContexto(db, c.env.DB);
    const errores = validarComponentes(ctx, datos.componentes, null);
    if (Object.keys(errores).length) return c.json({ error: Object.values(errores)[0], campos: errores }, 400);

    const { componentes, ...cabecera } = datos;
    const nuevo = await db.insert(producto).values(cabecera).returning({ id: producto.id }).get();
    try {
      await db.insert(productoItem).values(filasItems(nuevo.id, componentes));
    } catch (e) {
      await db.delete(producto).where(eq(producto.id, nuevo.id));
      throw e;
    }
    return c.json(nuevo, 201);
  })

  .put("/:id", validarJson(productoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const datos = c.req.valid("json");
    const existe = await db.select({ id: producto.id }).from(producto).where(eq(producto.id, id)).get();
    if (!existe) noEncontrado("El producto");
    if (await buscarPorNombre(db, producto, datos.nombre, id))
      conflicto(`Ya existe un producto llamado "${datos.nombre}".`);

    const ctx = await cargarContexto(db, c.env.DB);
    const errores = validarComponentes(ctx, datos.componentes, null);
    if (Object.keys(errores).length) return c.json({ error: Object.values(errores)[0], campos: errores }, 400);

    const { componentes, ...cabecera } = datos;
    await db.batch([
      db
        .update(producto)
        .set({
          ...cabecera,
          precioVenta: cabecera.precioVenta ?? null,
          margenObjetivo: cabecera.margenObjetivo ?? null,
          actualizadoEn: AHORA,
        })
        .where(eq(producto.id, id)),
      db.delete(productoItem).where(eq(productoItem.productoId, id)),
      db.insert(productoItem).values(filasItems(id, componentes)),
    ]);
    return c.json({ id });
  })

  .patch("/:id/activo", validarJson(activoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const act = await db
      .update(producto)
      .set({ activo: c.req.valid("json").activo, actualizadoEn: AHORA })
      .where(eq(producto.id, idParam(c)))
      .returning({ id: producto.id })
      .get();
    if (!act) noEncontrado("El producto");
    return c.json(act);
  })

  // Nada depende de un producto: se puede eliminar siempre (sus componentes se borran en cascada)
  .delete("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const borrado = await db.delete(producto).where(eq(producto.id, idParam(c))).returning({ id: producto.id }).get();
    if (!borrado) noEncontrado("El producto");
    return c.json({ ok: true });
  });
