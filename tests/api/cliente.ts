// Cliente para las pruebas de integración de la API (npm run test:api).
import { readFileSync } from "node:fs";

export const BASE = process.env.API_URL ?? "http://localhost:5173";

/** Lee las credenciales locales de .dev.vars (el mismo archivo que usa `npm run dev`). */
function credenciales() {
  const vars = Object.fromEntries(
    readFileSync(new URL("../../.dev.vars", import.meta.url), "utf8")
      .split(/\r?\n/)
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
  );
  return { usuario: vars.AUTH_USER, clave: vars.AUTH_PASSWORD };
}

export type Respuesta<T = any> = { status: number; body: T }; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function llamar<T = any>( // eslint-disable-line @typescript-eslint/no-explicit-any
  method: string,
  path: string,
  body?: unknown,
  opciones: { cookie?: string; headers?: Record<string, string> } = {},
): Promise<Respuesta<T>> {
  const r = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(opciones.cookie ? { cookie: opciones.cookie } : {}),
      ...opciones.headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: (await r.json().catch(() => null)) as T };
}

/** Inicia sesión y devuelve un cliente autenticado. */
export async function sesion() {
  const { usuario, clave } = credenciales();
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.1" },
    body: JSON.stringify({ usuario, clave }),
  });
  if (!r.ok) throw new Error(`No se pudo iniciar sesión en ${BASE} (${r.status}). ¿Está corriendo npm run dev?`);
  const cookie = r.headers.get("set-cookie")!.split(";")[0];
  const api = <T = any>(method: string, path: string, body?: unknown) => llamar<T>(method, path, body, { cookie }); // eslint-disable-line @typescript-eslint/no-explicit-any
  return { cookie, api, get: <T = any>(p: string) => api<T>("GET", p) }; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export { credenciales };
