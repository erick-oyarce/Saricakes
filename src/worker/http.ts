import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import type { ZodType } from "zod";
import { erroresPorCampo } from "@shared/validacion";

/** Valida el body JSON. Responde 400 con { error, campos } si no es válido. */
export const validarJson = <T extends ZodType>(schema: T) =>
  zValidator("json", schema, (result, c) => {
    if (!result.success) {
      const campos = erroresPorCampo(result.error);
      return c.json({ error: Object.values(campos)[0] ?? "Datos inválidos.", campos }, 400);
    }
  });

/** Lee un parámetro numérico de la URL (ej. :id). */
export function idParam(c: Context, nombre = "id"): number {
  const n = Number(c.req.param(nombre));
  if (!Number.isInteger(n) || n <= 0) throw new HTTPException(400, { message: "Identificador inválido." });
  return n;
}

export function noEncontrado(que: string): never {
  throw new HTTPException(404, { message: `${que} no existe o fue eliminado.` });
}

export function conflicto(mensaje: string): never {
  throw new HTTPException(409, { message: mensaje });
}

export function solicitudInvalida(mensaje: string): never {
  throw new HTTPException(400, { message: mensaje });
}
