import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { and, eq, notExists } from "drizzle-orm";
import type { Resumen } from "@shared/tipos";
import { authRoutes, requireAuth } from "./auth";
import { getDb, schema } from "./db";
import { leerConfig, ultimasCompras } from "./servicios/precios";
import { proveedoresRoutes } from "./routes/proveedores";
import { comprasRoutes, insumosRoutes } from "./routes/insumos";
import { recetasRoutes } from "./routes/recetas";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>().basePath("/api");

// Rutas públicas
app.get("/health", (c) => c.json({ ok: true }));
app.route("/auth", authRoutes);

// Todo lo demás requiere sesión
app.use("*", requireAuth);

app.get("/auth/me", (c) => c.json({ usuario: c.get("usuario") }));
app.get("/config", async (c) => c.json(await leerConfig(c.env.DB)));

app.route("/proveedores", proveedoresRoutes);
app.route("/insumos", insumosRoutes);
app.route("/compras", comprasRoutes);
app.route("/recetas", recetasRoutes);

// Resumen para la pantalla de Inicio
app.get("/resumen", async (c) => {
  const db = getDb(c.env.DB);
  const { insumo, compra, receta, producto } = schema;
  const config = await leerConfig(c.env.DB);
  const [insumos, insumosSinPrecio, recetas, productos, ultimas] = await Promise.all([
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
  ]);
  const resumen: Resumen = { insumos, insumosSinPrecio, recetas, productos, ultimasCompras: ultimas };
  return c.json(resumen);
});

app.notFound((c) => c.json({ error: "Ruta no encontrada." }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Error interno del servidor." }, 500);
});

export default app;
