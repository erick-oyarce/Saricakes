import { Hono } from "hono";
import { authRoutes, requireAuth } from "./auth";
import { getDb, schema } from "./db";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>().basePath("/api");

// Rutas públicas
app.get("/health", (c) => c.json({ ok: true }));
app.route("/auth", authRoutes);

// Todo lo demás requiere sesión
app.use("*", requireAuth);

app.get("/auth/me", (c) => c.json({ usuario: c.get("usuario") }));

// Resumen para la pantalla de Inicio (se completa en las fases 2–4)
app.get("/resumen", async (c) => {
  const db = getDb(c.env.DB);
  const [insumos, recetas, productos] = await Promise.all([
    db.$count(schema.insumo),
    db.$count(schema.receta),
    db.$count(schema.producto),
  ]);
  return c.json({ insumos, recetas, productos });
});

app.notFound((c) => c.json({ error: "Ruta no encontrada." }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Error interno del servidor." }, 500);
});

export default app;
