import { Hono, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { sign, verify } from "hono/jwt";
import type { AppEnv } from "./types";

// Login único con credenciales definidas como secrets (ver doc/02-arquitectura.md).

const COOKIE = "sesion";
const DURACION_SEG = 60 * 60 * 24 * 30; // 30 días

/** Comparación en tiempo constante (compara hashes para igualar longitudes). */
async function igualesSeguro(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

function esHttps(url: string) {
  return new URL(url).protocol === "https:";
}

export const authRoutes = new Hono<AppEnv>()
  .post("/login", async (c) => {
    const body = await c.req.json<{ usuario?: string; clave?: string }>().catch(() => null);
    const usuario = body?.usuario?.trim() ?? "";
    const clave = body?.clave ?? "";

    const [okUsuario, okClave] = await Promise.all([
      igualesSeguro(usuario, c.env.AUTH_USER),
      igualesSeguro(clave, c.env.AUTH_PASSWORD),
    ]);
    if (!okUsuario || !okClave) {
      return c.json({ error: "Usuario o contraseña incorrectos." }, 401);
    }

    const exp = Math.floor(Date.now() / 1000) + DURACION_SEG;
    const token = await sign({ sub: usuario, exp }, c.env.SESSION_SECRET, "HS256");
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      secure: esHttps(c.req.url),
      sameSite: "Strict",
      path: "/",
      maxAge: DURACION_SEG,
    });
    return c.json({ usuario });
  })
  .post("/logout", (c) => {
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

/** Exige sesión válida. Deja el usuario en c.get("usuario"). */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, COOKIE);
  if (!token) return c.json({ error: "No autenticado." }, 401);
  try {
    const payload = await verify(token, c.env.SESSION_SECRET, "HS256");
    c.set("usuario", String(payload.sub));
  } catch {
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ error: "Sesión expirada." }, 401);
  }
  await next();
};
