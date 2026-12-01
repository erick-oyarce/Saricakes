import { Hono } from "hono";
import { eq, sql } from "drizzle-orm";
import { buscarPorNombre } from "../nombres";
import { activoSchema, recetaSchema } from "@shared/validacion";
import type { ComponenteDetalle, RecetaDetalle, RecetaResumen, Uso } from "@shared/tipos";
import { getDb, schema, type Db } from "../db";
import { conflicto, idParam, noEncontrado, validarJson } from "../http";
import { cargarContexto, validarComponentes, type Contexto, type RecetaCargada } from "../servicios/costos";
import type { AppEnv } from "../types";

const { receta, recetaItem, producto, productoItem } = schema;
const AHORA = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

function resumen(ctx: Contexto, r: RecetaCargada): RecetaResumen {
  const c = ctx.calc.costoReceta(r.id);
  return {
    id: r.id,
    nombre: r.nombre,
    rendimientoCantidad: r.rendimientoCantidad,
    rendimientoUnidad: r.rendimientoUnidad,
    activo: r.activo,
    componentes: r.componentes.length,
    costoLoteNeto: c?.totalNeto ?? 0,
    costoUnitarioNeto: c?.unitarioNeto ?? 0,
    incompleto: c?.incompleto ?? true,
    faltantes: c?.faltantes ?? [],
  };
}

async function usosDeReceta(db: Db, id: number): Promise<Uso[]> {
  const [recetas, productos] = await Promise.all([
    db
      .selectDistinct({ id: receta.id, nombre: receta.nombre })
      .from(recetaItem)
      .innerJoin(receta, eq(receta.id, recetaItem.recetaId))
      .where(eq(recetaItem.subRecetaId, id)),
    db
      .selectDistinct({ id: producto.id, nombre: producto.nombre })
      .from(productoItem)
      .innerJoin(producto, eq(producto.id, productoItem.productoId))
      .where(eq(productoItem.recetaId, id)),
  ]);
  return [
    ...recetas.map((r) => ({ tipo: "receta" as const, ...r })),
    ...productos.map((p) => ({ tipo: "producto" as const, ...p })),
  ];
}

const nombreDuplicado = (db: Db, nombre: string, excluirId?: number) =>
  buscarPorNombre(db, receta, nombre, excluirId);

const filasItems = (recetaId: number, componentes: { tipo: string; refId: number; cantidad: number; unidad: string }[]) =>
  componentes.map((c, orden) => ({
    recetaId,
    insumoId: c.tipo === "insumo" ? c.refId : null,
    subRecetaId: c.tipo === "receta" ? c.refId : null,
    cantidad: c.cantidad,
    unidad: c.unidad.toLowerCase(),
    orden,
  }));

export const recetasRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const ctx = await cargarContexto(getDb(c.env.DB), c.env.DB);
    const lista = [...ctx.recetas.values()].map((r) => resumen(ctx, r));
    lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    return c.json(lista);
  })

  .get("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const ctx = await cargarContexto(db, c.env.DB);
    const r = ctx.recetas.get(id);
    if (!r) noEncontrado("La receta");

    const costo = ctx.calc.costoReceta(id);
    const detalle: ComponenteDetalle[] = r.componentes.map((comp, i) => {
      const ref = comp.tipo === "insumo" ? ctx.insumos.get(comp.refId) : ctx.recetas.get(comp.refId);
      const cc = costo?.componentes[i];
      return {
        ...comp,
        nombre: ref?.nombre ?? "(eliminado)",
        unidadRef:
          comp.tipo === "insumo"
            ? (ctx.insumos.get(comp.refId)?.unidadBase ?? "g")
            : (ctx.recetas.get(comp.refId)?.rendimientoUnidad ?? "unidad"),
        costoNeto: cc?.costoNeto ?? null,
        incompleto: cc?.incompleto ?? true,
        // ojo: problema puede ser null (sin problema); solo es "ciclo" si no hubo cálculo
        problema: cc ? cc.problema : "ciclo",
      };
    });

    const res: RecetaDetalle = {
      ...resumen(ctx, r),
      preparacion: r.preparacion,
      detalle,
      faltantesNombres: (costo?.faltantes ?? []).map((fid) => ({ id: fid, nombre: ctx.insumos.get(fid)?.nombre ?? "?" })),
      usadaEn: await usosDeReceta(db, id),
    };
    return c.json(res);
  })

  .post("/", validarJson(recetaSchema), async (c) => {
    const db = getDb(c.env.DB);
    const datos = c.req.valid("json");
    if (await nombreDuplicado(db, datos.nombre)) conflicto(`Ya existe una receta llamada "${datos.nombre}".`);

    const ctx = await cargarContexto(db, c.env.DB);
    const errores = validarComponentes(ctx, datos.componentes, null);
    if (Object.keys(errores).length) return c.json({ error: Object.values(errores)[0], campos: errores }, 400);

    const { componentes, ...cabecera } = datos;
    const nueva = await db.insert(receta).values(cabecera).returning({ id: receta.id }).get();
    try {
      await db.insert(recetaItem).values(filasItems(nueva.id, componentes));
    } catch (e) {
      await db.delete(receta).where(eq(receta.id, nueva.id)); // deshacer la cabecera
      throw e;
    }
    return c.json(nueva, 201);
  })

  .put("/:id", validarJson(recetaSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const datos = c.req.valid("json");

    const ctx = await cargarContexto(db, c.env.DB);
    const actual = ctx.recetas.get(id);
    if (!actual) noEncontrado("La receta");
    if (await nombreDuplicado(db, datos.nombre, id)) conflicto(`Ya existe una receta llamada "${datos.nombre}".`);

    // Si otras recetas/productos la usan, cambiar el tipo de rendimiento rompería sus unidades
    if (datos.rendimientoUnidad !== actual.rendimientoUnidad) {
      const usos = await usosDeReceta(db, id);
      if (usos.length)
        conflicto(
          `No se puede cambiar la unidad del rendimiento: la usan ${usos.map((u) => `"${u.nombre}"`).join(", ")}.`,
        );
    }

    const errores = validarComponentes(ctx, datos.componentes, id);
    if (Object.keys(errores).length) return c.json({ error: Object.values(errores)[0], campos: errores }, 400);

    const { componentes, ...cabecera } = datos;
    // batch = transacción: o se guarda todo o nada
    await db.batch([
      db.update(receta).set({ ...cabecera, actualizadoEn: AHORA }).where(eq(receta.id, id)),
      db.delete(recetaItem).where(eq(recetaItem.recetaId, id)),
      db.insert(recetaItem).values(filasItems(id, componentes)),
    ]);
    return c.json({ id });
  })

  .patch("/:id/activo", validarJson(activoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const act = await db
      .update(receta)
      .set({ activo: c.req.valid("json").activo, actualizadoEn: AHORA })
      .where(eq(receta.id, id))
      .returning({ id: receta.id })
      .get();
    if (!act) noEncontrado("La receta");
    return c.json(act);
  })

  .delete("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const existe = await db.select({ id: receta.id }).from(receta).where(eq(receta.id, id)).get();
    if (!existe) noEncontrado("La receta");
    const usos = await usosDeReceta(db, id);
    if (usos.length) {
      conflicto(
        `No se puede eliminar: se usa en ${usos.map((u) => `"${u.nombre}"`).join(", ")}. Puedes desactivarla en su lugar.`,
      );
    }
    await db.delete(receta).where(eq(receta.id, id)); // sus componentes se borran en cascada
    return c.json({ ok: true });
  });
