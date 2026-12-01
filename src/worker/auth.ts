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

// ---------- Protección contra fuerza bruta ----------
// Los intentos fallidos se guardan en D1 (un Worker no conserva memoria entre requests).
export const LIMITE_POR_IP = 5;
// Por si alguien rota IPs. Alto a propósito: un límite global bajo permitiría a un atacante
// bloquear al usuario real fallando a propósito. La defensa principal es una clave larga.
export const LIMITE_GLOBAL = 100;
export const VENTANA_MIN = 15;

/** IP real del cliente: en Cloudflare la pone el borde (no se puede falsificar); en local no existe. */
const ipDe = (c: { req: { header: (n: string) => string | undefined } }) => c.req.header("cf-connecting-ip") ?? "local";

async function estadoBloqueo(d1: D1Database, ip: string) {
  const desde = new Date(Date.now() - VENTANA_MIN * 60_000).toISOString();
  const [porIp, global] = await d1.batch<{ n: number; primero: string | null }>([
    d1.prepare("SELECT COUNT(*) AS n, MIN(creado_en) AS primero FROM intento_login WHERE ip = ? AND creado_en > ?").bind(ip, desde),
    d1.prepare("SELECT COUNT(*) AS n, MIN(creado_en) AS primero FROM intento_login WHERE creado_en > ?").bind(desde),
  ]);
  const fIp = porIp.results[0];
  const fGl = global.results[0];
  const bloqueado = fIp.n >= LIMITE_POR_IP ? fIp : fGl.n >= LIMITE_GLOBAL ? fGl : null;
  const segundos = bloqueado?.primero
    ? Math.max(1, Math.ceil((new Date(bloqueado.primero).getTime() + VENTANA_MIN * 60_000 - Date.now()) / 1000))
    : 0;
  return { fallosIp: fIp.n, bloqueado: bloqueado != null, segundos };
}

export const authRoutes = new Hono<AppEnv>()
  .post("/login", async (c) => {
    const d1 = c.env.DB;
    const ip = ipDe(c);

    // Limpieza de intentos viejos (barata: hay índice por fecha)
    await d1.prepare("DELETE FROM intento_login WHERE creado_en < ?").bind(new Date(Date.now() - 86_400_000).toISOString()).run();

    const estado = await estadoBloqueo(d1, ip);
    if (estado.bloqueado) {
      const min = Math.ceil(estado.segundos / 60);
      c.header("Retry-After", String(estado.segundos));
      return c.json(
        { error: `Demasiados intentos fallidos. Espera ${min} ${min === 1 ? "minuto" : "minutos"} e intenta de nuevo.` },
        429,
      );
    }

    // Sin credenciales configuradas no se compara nada: TextEncoder convierte `undefined` en ""
    // y un login con usuario y clave vacíos coincidiría (ver doc/02-arquitectura.md › Autenticación).
    if (!c.env.AUTH_USER || !c.env.AUTH_PASSWORD || !c.env.SESSION_SECRET) {
      console.error("Faltan secrets AUTH_USER / AUTH_PASSWORD / SESSION_SECRET");
      return c.json({ error: "El ingreso aún no está configurado en el servidor." }, 503);
    }

    const body = await c.req.json<{ usuario?: string; clave?: string }>().catch(() => null);
    const usuario = body?.usuario?.trim() ?? "";
    const clave = body?.clave ?? "";
    if (!usuario || !clave) return c.json({ error: "Ingresa usuario y contraseña." }, 400);

    const [okUsuario, okClave] = await Promise.all([
      igualesSeguro(usuario, c.env.AUTH_USER),
      igualesSeguro(clave, c.env.AUTH_PASSWORD),
    ]);
    if (!okUsuario || !okClave) {
      await d1.prepare("INSERT INTO intento_login (ip) VALUES (?)").bind(ip).run();
      const quedan = LIMITE_POR_IP - (estado.fallosIp + 1);
      return c.json(
        {
          error:
            quedan > 0
              ? `Usuario o contraseña incorrectos. ${quedan === 1 ? "Te queda 1 intento" : `Te quedan ${quedan} intentos`}.`
              : `Usuario o contraseña incorrectos. Por seguridad, el ingreso queda bloqueado ${VENTANA_MIN} minutos.`,
        },
        401,
      );
    }

    await d1.prepare("DELETE FROM intento_login WHERE ip = ?").bind(ip).run();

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
  if (!token || !c.env.SESSION_SECRET) return c.json({ error: "No autenticado." }, 401);
  try {
    const payload = await verify(token, c.env.SESSION_SECRET, "HS256");
    c.set("usuario", String(payload.sub));
  } catch {
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ error: "Sesión expirada." }, 401);
  }
  await next();
};
