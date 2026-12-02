import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { and, eq, isNotNull, notExists } from "drizzle-orm";
import { requiereAviso } from "@shared/stock";
import type { Resumen } from "@shared/tipos";
import { authRoutes, requireAuth } from "./auth";
import { getDb, schema } from "./db";
import { leerConfig, ultimasCompras } from "./servicios/precios";
import { proveedoresRoutes } from "./routes/proveedores";
import { comprasRoutes, insumosRoutes } from "./routes/insumos";
import { recetasRoutes } from "./routes/recetas";
import { listarProductos, productosRoutes } from "./routes/productos";
import { cargarContexto } from "./servicios/costos";
import { exportarRoutes } from "./routes/exportar";
import { produccionRoutes } from "./routes/produccion";
import { codigosInsumoRoutes, codigosRoutes } from "./routes/codigos";
import { stockPorInsumo } from "./servicios/stock";
import { validarJson } from "./http";
import { configSchema } from "@shared/validacion";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>().basePath("/api");

// Rutas públicas
app.get("/health", (c) => c.json({ ok: true }));
app.route("/auth", authRoutes);

// Todo lo demás requiere sesión
app.use("*", requireAuth);

app.get("/auth/me", (c) => c.json({ usuario: c.get("usuario") }));
app.get("/config", async (c) => c.json(await leerConfig(c.env.DB)));
app.put("/config", validarJson(configSchema), async (c) => {
  const { ivaTasa, mostrarConIva } = c.req.valid("json");
  const upsert = "INSERT INTO config (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor";
  await c.env.DB.batch([
    c.env.DB.prepare(upsert).bind("iva_tasa", String(ivaTasa)),
    c.env.DB.prepare(upsert).bind("mostrar_con_iva", mostrarConIva ? "1" : "0"),
  ]);
  return c.json(await leerConfig(c.env.DB));
});
app.route("/export", exportarRoutes);

app.route("/proveedores", proveedoresRoutes);
app.route("/insumos", insumosRoutes);
app.route("/insumos", codigosInsumoRoutes);
app.route("/codigos", codigosRoutes);
app.route("/compras", comprasRoutes);
app.route("/recetas", recetasRoutes);
app.route("/productos", productosRoutes);
app.route("/produccion", produccionRoutes);

// Resumen para la pantalla de Inicio
app.get("/resumen", async (c) => {
  const db = getDb(c.env.DB);
  const { insumo, compra, receta, producto } = schema;
  const [config, ctx] = await Promise.all([leerConfig(c.env.DB), cargarContexto(db, c.env.DB)]);
  const [insumos, insumosSinPrecio, recetas, productos, ultimas, listaProductos] = await Promise.all([
    db.$count(insumo),
    db.$count(
      insumo,
      and(
        eq(insumo.activo, true),
        notExists(db.select().from(compra).where(eq(compra.insumoId, insumo.id))),
      ),
    ),
    db.$count(receta),
    db.$count(producto),
    ultimasCompras(c.env.DB, config.ivaTasa),
    listarProductos(db, ctx),
  ]);
  const [stock, filasInsumos] = await Promise.all([
    stockPorInsumo(c.env.DB),
    db
      .select({ id: insumo.id, nombre: insumo.nombre, unidadBase: insumo.unidadBase, stockMinimo: insumo.stockMinimo })
      .from(insumo)
      .where(and(eq(insumo.activo, true), isNotNull(insumo.stockMinimo))),
  ]);
  const insumosStockBajo = filasInsumos
    .map((i) => ({ ...i, stockMinimo: i.stockMinimo!, stock: stock.get(i.id) ?? 0 }))
    .filter((i) => requiereAviso(i.stock, i.stockMinimo))
    .sort((a, b) => a.stock / a.stockMinimo - b.stock / b.stockMinimo); // lo más urgente primero
  const productosMargenBajo = listaProductos
    .filter((p) => p.activo && (p.analisis.estado === "bajo" || p.analisis.estado === "perdida"))
    .map((p) => ({
      id: p.id,
      nombre: p.nombre,
      estado: p.analisis.estado as "bajo" | "perdida",
      margenReal: p.analisis.margenReal,
    }));
  const resumen: Resumen = {
    insumos,
    insumosSinPrecio,
    recetas,
    productos,
    insumosStockBajo,
    productosMargenBajo,
    ultimasCompras: ultimas,
  };
  return c.json(resumen);
});

app.notFound((c) => c.json({ error: "Ruta no encontrada." }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Error interno del servidor." }, 500);
});

export default app;
