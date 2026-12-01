import { Hono } from "hono";
import { z } from "zod";
import { desc, eq, inArray } from "drizzle-orm";
import { produccionSchema } from "@shared/validacion";
import type { Produccion } from "@shared/tipos";
import { getDb, schema } from "../db";
import { idParam, noEncontrado, solicitudInvalida, validarJson } from "../http";
import { cargarContexto } from "../servicios/costos";
import { minimosPorInsumo, simularProduccion, stockPorInsumo } from "../servicios/stock";
import type { AppEnv } from "../types";
import { cargarProductos } from "./productos";

const { produccion, movimientoStock, insumo } = schema;

const simularSchema = z.object({
  productoId: z.number().int().positive(),
  cantidad: z.number().positive().max(100_000),
});

/**
 * Producción (doc/01-requerimientos.md › M8): registrar "hice N unidades de un producto"
 * descuenta del stock todos los insumos que consume, abriendo sus recetas y sub-recetas.
 */
export const produccionRoutes = new Hono<AppEnv>()
  // Últimas producciones con lo que descontaron
  .get("/", async (c) => {
    const db = getDb(c.env.DB);
    const filas = await db.select().from(produccion).orderBy(desc(produccion.fecha), desc(produccion.creadoEn)).limit(50);
    const ids = filas.map((p) => p.id);
    const movs = ids.length
      ? await db
          .select({ m: movimientoStock, nombre: insumo.nombre, unidadBase: insumo.unidadBase })
          .from(movimientoStock)
          .innerJoin(insumo, eq(insumo.id, movimientoStock.insumoId))
          .where(inArray(movimientoStock.produccionId, ids))
      : [];
    const lista: Produccion[] = filas.map((p) => ({
      ...p,
      consumo: movs
        .filter((x) => x.m.produccionId === p.id)
        .map((x) => ({ insumoId: x.m.insumoId, nombre: x.nombre, unidadBase: x.unidadBase, cantidad: -x.m.cantidad }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    }));
    return c.json(lista);
  })

  // Vista previa: qué se descontaría y cómo queda el stock (no guarda nada)
  .post("/simular", validarJson(simularSchema), async (c) => {
    const db = getDb(c.env.DB);
    const { productoId, cantidad } = c.req.valid("json");
    const [ctx, [p], stock, minimos] = await Promise.all([
      cargarContexto(db, c.env.DB),
      cargarProductos(db, productoId),
      stockPorInsumo(c.env.DB),
      minimosPorInsumo(c.env.DB),
    ]);
    if (!p) noEncontrado("El producto");
    return c.json(simularProduccion(ctx, p.componentes, cantidad, stock, minimos));
  })

  .post("/", validarJson(produccionSchema), async (c) => {
    const db = getDb(c.env.DB);
    const datos = c.req.valid("json");
    const [ctx, [p], stock, minimos] = await Promise.all([
      cargarContexto(db, c.env.DB),
      cargarProductos(db, datos.productoId),
      stockPorInsumo(c.env.DB),
      minimosPorInsumo(c.env.DB),
    ]);
    if (!p) noEncontrado("El producto");
    const sim = simularProduccion(ctx, p.componentes, datos.cantidad, stock, minimos);
    if (sim.consumo.length === 0) solicitudInvalida("Este producto no consume insumos que se puedan descontar.");

    const nueva = await db
      .insert(produccion)
      .values({ productoId: p.id, productoNombre: p.nombre, cantidad: datos.cantidad, fecha: datos.fecha, notas: datos.notas ?? null })
      .returning({ id: produccion.id })
      .get();
    try {
      await db.insert(movimientoStock).values(
        sim.consumo.map((x) => ({
          insumoId: x.insumoId,
          tipo: "produccion" as const,
          cantidad: -x.cantidad,
          fecha: datos.fecha,
          produccionId: nueva.id,
        })),
      );
    } catch (e) {
      await db.delete(produccion).where(eq(produccion.id, nueva.id));
      throw e;
    }
    // Devuelve también cómo quedó el stock, para avisar al usuario de inmediato
    return c.json({ id: nueva.id, ...sim }, 201);
  })

  // Deshacer: borra la producción y sus movimientos (el stock vuelve a como estaba)
  .delete("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const borrada = await db.delete(produccion).where(eq(produccion.id, idParam(c))).returning({ id: produccion.id }).get();
    if (!borrada) noEncontrado("La producción");
    return c.json({ ok: true });
  });
