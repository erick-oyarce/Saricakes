import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { precioBaseNeto } from "@shared/precios";
import type { Exportacion } from "@shared/tipos";
import { getDb, schema } from "../db";
import { cargarContexto, detallarComponentes } from "../servicios/costos";
import type { AppEnv } from "../types";
import { listarInsumos } from "./insumos";
import { listarProductos } from "./productos";
import { listarProveedores } from "./proveedores";
import { listarRecetas } from "./recetas";

const { compra, proveedor, insumo, equivalencia } = schema;

/**
 * GET /api/export — todos los datos en JSON. El navegador arma el .xlsx
 * (el plan gratuito de Workers limita el CPU por request; ver doc/02-arquitectura.md).
 */
export const exportarRoutes = new Hono<AppEnv>().get("/", async (c) => {
  const db = getDb(c.env.DB);
  const ctx = await cargarContexto(db, c.env.DB);
  const iva = ctx.config.ivaTasa;

  const [proveedores, insumos, filasCompras, filasEquiv, productos] = await Promise.all([
    listarProveedores(db),
    listarInsumos(db, c.env.DB),
    db
      .select({ c: compra, proveedorNombre: proveedor.nombre, insumoNombre: insumo.nombre, unidadBase: insumo.unidadBase })
      .from(compra)
      .innerJoin(insumo, eq(insumo.id, compra.insumoId))
      .leftJoin(proveedor, eq(proveedor.id, compra.proveedorId))
      .orderBy(desc(compra.fecha), desc(compra.creadoEn)),
    db
      .select({ e: equivalencia, insumoNombre: insumo.nombre, unidadBase: insumo.unidadBase })
      .from(equivalencia)
      .innerJoin(insumo, eq(insumo.id, equivalencia.insumoId)),
    listarProductos(db, ctx),
  ]);

  const recetas = listarRecetas(ctx).map((r) => {
    const cargada = ctx.recetas.get(r.id)!;
    return {
      ...r,
      preparacion: cargada.preparacion,
      detalle: detallarComponentes(ctx, cargada.componentes, ctx.calc.costoReceta(r.id)),
    };
  });

  // Los productos traen solo el resumen; se agrega el detalle por componente
  const { productoItem } = schema;
  const items = await db.select().from(productoItem);
  const productosConDetalle = productos.map((p) => {
    const comps = items
      .filter((it) => it.productoId === p.id)
      .sort((a, b) => a.orden - b.orden)
      .map((it) => ({
        tipo: (it.insumoId != null ? "insumo" : "receta") as "insumo" | "receta",
        refId: (it.insumoId ?? it.recetaId)!,
        cantidad: it.cantidad,
        unidad: it.unidad,
      }));
    return { ...p, detalle: detallarComponentes(ctx, comps, ctx.calc.costoComponentes(comps)) };
  });

  const [movs, producciones] = await Promise.all([
    c.env.DB.prepare(
      `SELECT m.id, m.tipo, m.cantidad, m.fecha, m.notas, m.creado_en, i.nombre AS insumo_nombre, i.unidad_base,
              p.producto_nombre
       FROM movimiento_stock m
       JOIN insumo i ON i.id = m.insumo_id
       LEFT JOIN produccion p ON p.id = m.produccion_id
       ORDER BY m.fecha DESC, m.creado_en DESC`,
    ).all<{
      id: number;
      tipo: Exportacion["movimientos"][number]["tipo"];
      cantidad: number;
      fecha: string;
      notas: string | null;
      creado_en: string;
      insumo_nombre: string;
      unidad_base: Exportacion["movimientos"][number]["unidadBase"];
      producto_nombre: string | null;
    }>(),
    db.select().from(schema.produccion).orderBy(desc(schema.produccion.fecha), desc(schema.produccion.creadoEn)),
  ]);

  const codigos = await db
    .select({ codigo: schema.codigoBarras.codigo, descripcion: schema.codigoBarras.descripcion, insumoNombre: insumo.nombre })
    .from(schema.codigoBarras)
    .innerJoin(insumo, eq(insumo.id, schema.codigoBarras.insumoId));

  const res: Exportacion = {
    codigos: codigos.sort((a, b) => a.insumoNombre.localeCompare(b.insumoNombre, "es")),
    movimientos: movs.results.map((m) => ({
      id: m.id,
      tipo: m.tipo,
      cantidad: m.cantidad,
      fecha: m.fecha,
      notas: m.notas,
      creadoEn: m.creado_en,
      productoNombre: m.producto_nombre,
      insumoNombre: m.insumo_nombre,
      unidadBase: m.unidad_base,
    })),
    producciones,
    fecha: new Date().toISOString(),
    config: ctx.config,
    proveedores,
    insumos,
    compras: filasCompras.map(({ c: k, proveedorNombre, insumoNombre, unidadBase }) => ({
      ...k,
      proveedorNombre,
      insumoNombre,
      unidadBase,
      precioBaseNeto: precioBaseNeto(k, iva),
    })),
    equivalencias: filasEquiv.map(({ e, insumoNombre, unidadBase }) => ({
      unidad: e.unidad,
      cantidadBase: e.cantidadBase,
      insumoNombre,
      unidadBase,
    })),
    recetas,
    productos: productosConDetalle,
  };
  return c.json(res);
});
