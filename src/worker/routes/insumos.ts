import { Hono } from "hono";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  activoSchema,
  ajusteStockSchema,
  compraSchema,
  equivalenciasSchema,
  insumoSchema,
  precioFijadoSchema,
} from "@shared/validacion";
import { precioBaseNeto, variacion } from "@shared/precios";
import { aUnidadBase, unidadLabel, type UnidadBase } from "@shared/unidades";
import type { Compra, InsumoDetalle, InsumoResumen, MovimientoStock, UsoInsumo } from "@shared/tipos";
import { estadoStock } from "@shared/stock";
import { getDb, schema, type Db } from "../db";
import { conflicto, idParam, noEncontrado, solicitudInvalida, validarJson } from "../http";
import { leerConfig, preciosVigentes } from "../servicios/precios";
import { equivalenciasPorInsumo } from "../servicios/costos";
import { stockPorInsumo } from "../servicios/stock";
import { buscarPorNombre } from "../nombres";
import { proveedorPorNombre } from "./proveedores";
import type { AppEnv } from "../types";

const { insumo, compra, proveedor, equivalencia, receta, recetaItem, producto, productoItem, movimientoStock, codigoBarras } = schema;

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
  const [filas, vigentes, equivs, stock] = await Promise.all([
    db.select().from(insumo),
    preciosVigentes(d1, config.ivaTasa),
    equivalenciasPorInsumo(db),
    stockPorInsumo(d1),
  ]);
  const lista: InsumoResumen[] = filas.map((i) => {
    const v = vigentes.get(i.id);
    const s = stock.get(i.id) ?? 0;
    return {
      stock: s,
      stockMinimo: i.stockMinimo,
      estadoStock: estadoStock(s, i.stockMinimo),
      stockControlado: stock.has(i.id),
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

    const [filasCompras, equivalencias, usadoEn, movimientos, codigos] = await Promise.all([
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
      c.env.DB.prepare(
        `SELECT m.id, m.tipo, m.cantidad, m.fecha, m.notas, m.creado_en, p.producto_nombre
         FROM movimiento_stock m LEFT JOIN produccion p ON p.id = m.produccion_id
         WHERE m.insumo_id = ? ORDER BY m.fecha DESC, m.creado_en DESC, m.id DESC`,
      )
        .bind(id)
        .all<{ id: number; tipo: MovimientoStock["tipo"]; cantidad: number; fecha: string; notas: string | null; creado_en: string; producto_nombre: string | null }>(),
      db
        .select({ codigo: codigoBarras.codigo, descripcion: codigoBarras.descripcion })
        .from(codigoBarras)
        .where(eq(codigoBarras.insumoId, id)),
    ]);
    const stock = movimientos.results.reduce((s, m) => s + m.cantidad, 0);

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
      stock,
      stockMinimo: i.stockMinimo,
      estadoStock: estadoStock(stock, i.stockMinimo),
      stockControlado: movimientos.results.length > 0,
      codigos,
      movimientos: movimientos.results.slice(0, 50).map((m) => ({
        id: m.id,
        tipo: m.tipo,
        cantidad: m.cantidad,
        fecha: m.fecha,
        notas: m.notas,
        productoNombre: m.producto_nombre,
        creadoEn: m.creado_en,
      })),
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
      const [tieneCompras, tieneMovimientos, usos] = await Promise.all([
        db.$count(compra, eq(compra.insumoId, id)),
        db.$count(movimientoStock, eq(movimientoStock.insumoId, id)),
        usosDeInsumo(db, id),
      ]);
      if (tieneCompras > 0 || tieneMovimientos > 0 || usos.length > 0) {
        conflicto(
          "No se puede cambiar la unidad base porque el insumo ya tiene compras o stock registrados, o se usa en recetas/productos.",
        );
      }
    }

    await db
      .update(insumo)
      .set({ ...datos, stockMinimo: datos.stockMinimo ?? null, actualizadoEn: AHORA })
      .where(eq(insumo.id, id));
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
    // La compra suma al stock (las compras anteriores a esta función no suman: el stock parte de cero)
    try {
      await db.insert(movimientoStock).values({
        insumoId: id,
        tipo: "compra",
        cantidad: valores.cantidadBase,
        fecha: valores.fecha,
        compraId: nueva.id,
      });
    } catch (e) {
      await db.delete(compra).where(eq(compra.id, nueva.id));
      throw e;
    }
    return c.json(nueva, 201);
  })

  // ---------- stock ----------

  /** Conteo (deja el stock en lo que realmente hay) o merma (resta). */
  .post("/:id/ajuste", validarJson(ajusteStockSchema), async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    await obtenerInsumo(db, id);
    const a = c.req.valid("json");
    let cantidad: number;
    if (a.modo === "conteo") {
      const fila = await c.env.DB.prepare("SELECT COALESCE(SUM(cantidad), 0) AS s FROM movimiento_stock WHERE insumo_id = ?")
        .bind(id)
        .first<{ s: number }>();
      cantidad = a.cantidad - (fila?.s ?? 0);
    } else {
      cantidad = -a.cantidad;
    }
    await db.insert(movimientoStock).values({ insumoId: id, tipo: a.modo, cantidad, fecha: a.fecha, notas: a.notas ?? null });
    return c.json({ id }, 201);
  })

  /** Deshacer un ajuste manual (las compras y producciones se deshacen desde su origen). */
  .delete("/:id/movimientos/:movId", async (c) => {
    const db = getDb(c.env.DB);
    const id = idParam(c);
    const movId = idParam(c, "movId");
    const m = await db
      .select({ tipo: movimientoStock.tipo })
      .from(movimientoStock)
      .where(and(eq(movimientoStock.id, movId), eq(movimientoStock.insumoId, id)))
      .get();
    if (!m) noEncontrado("El movimiento");
    if (m.tipo === "compra" || m.tipo === "produccion")
      conflicto(
        m.tipo === "compra"
          ? "Este movimiento viene de una compra: elimina o edita la compra."
          : "Este movimiento viene de una producción: deshazla desde Producción.",
      );
    await db.delete(movimientoStock).where(eq(movimientoStock.id, movId));
    return c.json({ ok: true });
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
    // Si la compra suma stock, su movimiento se actualiza con ella (en la misma transacción)
    await db.batch([
      db.update(compra).set(valores).where(eq(compra.id, id)),
      db
        .update(movimientoStock)
        .set({ cantidad: valores.cantidadBase, fecha: valores.fecha })
        .where(eq(movimientoStock.compraId, id)),
    ]);
    return c.json({ id });
  })

  // Si era el precio fijado, el insumo vuelve a usar la última compra (FK ON DELETE SET NULL).
  .delete("/:id", async (c) => {
    const db = getDb(c.env.DB);
    const borrada = await db.delete(compra).where(eq(compra.id, idParam(c))).returning({ id: compra.id }).get();
    if (!borrada) noEncontrado("La compra");
    return c.json({ ok: true });
  });
