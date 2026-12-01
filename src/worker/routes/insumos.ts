import { Hono } from "hono";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  activoSchema,
  compraSchema,
  equivalenciasSchema,
  insumoSchema,
  precioFijadoSchema,
} from "@shared/validacion";
import { precioBaseNeto, variacion } from "@shared/precios";
import { aUnidadBase, unidadLabel, type UnidadBase } from "@shared/unidades";
import type { Compra, InsumoDetalle, InsumoResumen, UsoInsumo } from "@shared/tipos";
import { getDb, schema, type Db } from "../db";
import { conflicto, idParam, noEncontrado, solicitudInvalida, validarJson } from "../http";
import { leerConfig, preciosVigentes } from "../servicios/precios";
import { equivalenciasPorInsumo } from "../servicios/costos";
import { buscarPorNombre } from "../nombres";
import { proveedorPorNombre } from "./proveedores";
import type { AppEnv } from "../types";

const { insumo, compra, proveedor, equivalencia, receta, recetaItem, producto, productoItem } = schema;

const AHORA = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

async function obtenerInsumo(db: Db, id: number) {
  const fila = await db.select().from(insumo).where(eq(insumo.id, id)).get();
  if (!fila) noEncontrado("El insumo");
  return fila;
}

const nombreDuplicado = (db: Db, nombre: string, excluirId?: number) =>
  buscarPorNombre(db, insumo, nombre, excluirId);

async function usosDeInsumo(db: Db, id: number): Promise<UsoInsumo[]> {
  const [recetas, productos] = await Promise.all([
    db
      .selectDistinct({ id: receta.id, nombre: receta.nombre })
      .from(recetaItem)
      .innerJoin(receta, eq(receta.id, recetaItem.recetaId))
      .where(eq(recetaItem.insumoId, id)),
    db
      .selectDistinct({ id: producto.id, nombre: producto.nombre })
      .from(productoItem)
      .innerJoin(producto, eq(producto.id, productoItem.productoId))
      .where(eq(productoItem.insumoId, id)),
  ]);
  return [
    ...recetas.map((r) => ({ tipo: "receta" as const, ...r })),
    ...productos.map((p) => ({ tipo: "producto" as const, ...p })),
  ];
}

/** Valida la compra y resuelve cantidad base + proveedor (creándolo si es nuevo). */
async function prepararCompra(
  db: Db,
  unidadBase: UnidadBase,
  datos: ReturnType<typeof compraSchema.parse>,
) {
  const cantidadBase = aUnidadBase(datos.cantidad, datos.unidad, unidadBase);
  if (cantidadBase == null) {
    solicitudInvalida(
      `La unidad "${unidadLabel(datos.unidad)}" no sirve para un insumo medido en ${unidadLabel(unidadBase)}.`,
    );
  }

  let proveedorId = datos.proveedorId ?? null;
  if (datos.proveedorNuevo) {
    const existente = await proveedorPorNombre(db, datos.proveedorNuevo);
    proveedorId =
      existente?.id ??
      (await db.insert(proveedor).values({ nombre: datos.proveedorNuevo }).returning({ id: proveedor.id }).get()).id;
  } else if (proveedorId) {
    const p = await db.select({ id: proveedor.id }).from(proveedor).where(eq(proveedor.id, proveedorId)).get();
    if (!p) noEncontrado("El proveedor");
  }

  return {
    fecha: datos.fecha,
    cantidad: datos.cantidad,
    unidad: datos.unidad.toLowerCase(),
    cantidadBase,
    valor: datos.valor,
    incluyeIva: datos.incluyeIva,
    proveedorId,
    notas: datos.notas ?? null,
  };
}

/** Lista de insumos con precio vigente (la usa también la exportación a Excel). */
export async function listarInsumos(db: Db, d1: D1Database): Promise<InsumoResumen[]> {
  const config = await leerConfig(d1);
  const [filas, vigentes, equivs] = await Promise.all([
    db.select().from(insumo),
    preciosVigentes(d1, config.ivaTasa),
    equivalenciasPorInsumo(db),
  ]);
  const lista: InsumoResumen[] = filas.map((i) => {
    const v = vigentes.get(i.id);
    return {
      id: i.id,
      nombre: i.nombre,
      categoria: i.categoria,
      unidadBase: i.unidadBase,
      activo: i.activo,
      notas: i.notas,
      precioFijado: i.precioFijadoCompraId != null,
      vigente: v?.compra ?? null,
      variacion: v?.variacion ?? null,
      equivalencias: equivs.get(i.id) ?? {},
    };
  });
  return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// ---------- /api/insumos ----------

export const insumosRoutes = new Hono<AppEnv>()
  .get("/", async (c) => c.json(await listarInsumos(getDb(c.env.DB), c.env.DB)))

  .get("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const [i, config] = await Promise.all([obtenerInsumo(db, id), leerConfig(c.env.DB)]);

    const [filasCompras, equivalencias, usadoEn] = await Promise.all([
      db
        .select({ c: compra, proveedorNombre: proveedor.nombre })
        .from(compra)
        .leftJoin(proveedor, eq(proveedor.id, compra.proveedorId))
        .where(eq(compra.insumoId, id))
        .orderBy(desc(compra.fecha), desc(compra.creadoEn), desc(compra.id)),
      db
        .select({ unidad: equivalencia.unidad, cantidadBase: equivalencia.cantidadBase })
        .from(equivalencia)
        .where(eq(equivalencia.insumoId, id)),
      usosDeInsumo(db, id),
    ]);

    const compras: Compra[] = filasCompras.map(({ c: k, proveedorNombre }) => ({
      ...k,
      proveedorNombre,
      precioBaseNeto: precioBaseNeto(k, config.ivaTasa),
    }));

    const idxVigente = i.precioFijadoCompraId
      ? compras.findIndex((k) => k.id === i.precioFijadoCompraId)
      : compras.length ? 0 : -1;
    const vig = idxVigente >= 0 ? compras[idxVigente] : null;
    const anterior = idxVigente >= 0 ? compras[idxVigente + 1] : undefined;

    const detalle: InsumoDetalle = {
      id: i.id,
      nombre: i.nombre,
      categoria: i.categoria,
      unidadBase: i.unidadBase,
      activo: i.activo,
      notas: i.notas,
      precioFijado: i.precioFijadoCompraId != null,
      vigente: vig,
      variacion: vig ? variacion(vig.precioBaseNeto, anterior?.precioBaseNeto) : null,
      compras,
      equivalencias,
      usadoEn,
    };
    return c.json(detalle);
  })

  .post("/", validarJson(insumoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const datos = c.req.valid("json");
    if (await nombreDuplicado(db, datos.nombre)) conflicto(`Ya existe un insumo llamado "${datos.nombre}".`);
    const nuevo = await db.insert(insumo).values(datos).returning({ id: insumo.id }).get();
    return c.json(nuevo, 201);
  })

  .put("/:id", validarJson(insumoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const datos = c.req.valid("json");
    const actual = await obtenerInsumo(db, id);
    if (await nombreDuplicado(db, datos.nombre, id)) conflicto(`Ya existe un insumo llamado "${datos.nombre}".`);

    if (datos.unidadBase !== actual.unidadBase) {
      const [tieneCompras, usos] = await Promise.all([
        db.$count(compra, eq(compra.insumoId, id)),
        usosDeInsumo(db, id),
      ]);
      if (tieneCompras > 0 || usos.length > 0) {
        conflicto(
          "No se puede cambiar la unidad base porque el insumo ya tiene compras registradas o se usa en recetas/productos.",
        );
      }
    }

    await db.update(insumo).set({ ...datos, actualizadoEn: AHORA }).where(eq(insumo.id, id));
    return c.json({ id });
  })

  .patch("/:id/activo", validarJson(activoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    await obtenerInsumo(db, id);
    await db.update(insumo).set({ activo: c.req.valid("json").activo, actualizadoEn: AHORA }).where(eq(insumo.id, id));
    return c.json({ id });
  })

  .put("/:id/precio-fijado", validarJson(precioFijadoSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    await obtenerInsumo(db, id);
    const { compraId } = c.req.valid("json");
    if (compraId != null) {
      const k = await db
        .select({ id: compra.id })
        .from(compra)
        .where(and(eq(compra.id, compraId), eq(compra.insumoId, id)))
        .get();
      if (!k) noEncontrado("La compra");
    }
    await db.update(insumo).set({ precioFijadoCompraId: compraId, actualizadoEn: AHORA }).where(eq(insumo.id, id));
    return c.json({ id });
  })

  .put("/:id/equivalencias", validarJson(equivalenciasSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const i = await obtenerInsumo(db, id);
    const { equivalencias } = c.req.valid("json");
    if (i.unidadBase === "unidad" && equivalencias.length > 0) {
      solicitudInvalida("Las medidas caseras solo aplican a insumos medidos en gramos o mililitros.");
    }
    const borrar = db.delete(equivalencia).where(eq(equivalencia.insumoId, id));
    if (equivalencias.length === 0) {
      await borrar;
    } else {
      // batch = transacción en D1
      await db.batch([borrar, db.insert(equivalencia).values(equivalencias.map((e) => ({ ...e, insumoId: id })))]);
    }
    return c.json({ id });
  })

  .delete("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    await obtenerInsumo(db, id);
    const usos = await usosDeInsumo(db, id);
    if (usos.length > 0) {
      conflicto(
        `No se puede eliminar: se usa en ${usos.map((u) => `"${u.nombre}"`).join(", ")}. Puedes desactivarlo en su lugar.`,
      );
    }
    await db.delete(insumo).where(eq(insumo.id, id)); // compras y equivalencias se borran en cascada
    return c.json({ ok: true });
  })

  // ---------- compras de un insumo ----------

  .post("/:id/compras", validarJson(compraSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const i = await obtenerInsumo(db, id);
    const valores = await prepararCompra(db, i.unidadBase, c.req.valid("json"));
    const nueva = await db
      .insert(compra)
      .values({ ...valores, insumoId: id })
      .returning({ id: compra.id })
      .get();
    return c.json(nueva, 201);
  });

// ---------- /api/compras/:id ----------

export const comprasRoutes = new Hono<AppEnv>()
  .put("/:id", validarJson(compraSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const actual = await db.select({ insumoId: compra.insumoId }).from(compra).where(eq(compra.id, id)).get();
    if (!actual) noEncontrado("La compra");
    const i = await obtenerInsumo(db, actual.insumoId);
    const valores = await prepararCompra(db, i.unidadBase, c.req.valid("json"));
    await db.update(compra).set(valores).where(eq(compra.id, id));
    return c.json({ id });
  })

  // Si era el precio fijado, el insumo vuelve a usar la última compra (FK ON DELETE SET NULL).
  .delete("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const borrada = await db.delete(compra).where(eq(compra.id, idParam(c))).returning({ id: compra.id }).get();
    if (!borrada) noEncontrado("La compra");
    return c.json({ ok: true });
  });
