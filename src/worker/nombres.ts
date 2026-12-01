import type { Db } from "./db";
import { schema } from "./db";

// SQLite lower() solo convierte A–Z: "AZÚCAR" ≠ "azúcar", "Ñ" ≠ "ñ".
// Por eso la unicidad de nombres se compara en JS (volumen pequeño).

const clave = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("es-CL");

type TablaConNombre = typeof schema.insumo | typeof schema.proveedor | typeof schema.receta | typeof schema.producto;

/** Devuelve el id de otro registro con el mismo nombre (sin distinguir mayúsculas), o undefined. */
export async function buscarPorNombre(
  db: Db,
  tabla: TablaConNombre,
  nombre: string,
  excluirId?: number,
): Promise<number | undefined> {
  const filas = await db.select({ id: tabla.id, nombre: tabla.nombre }).from(tabla);
  const k = clave(nombre);
  return filas.find((f) => f.id !== excluirId && clave(f.nombre) === k)?.id;
}
