// Protección del login contra fuerza bruta.
// Usa IPs de prueba en la cabecera cf-connecting-ip para no bloquear
// el uso normal. En producción esa cabecera la pone Cloudflare y no se puede falsificar.
import { describe, expect, it } from "vitest";
import { credenciales, llamar } from "./cliente";

// Rango de pruebas de red (RFC 2544, 198.18.0.0/15): ~65 mil IPs, para que una corrida no choque
// con IPs bloqueadas por corridas anteriores (el bloqueo dura 15 min).
const ipAzar = () => `198.18.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 254) + 1}`;
const login = (ip: string, usuario: string, clave: string) =>
  llamar("POST", "/auth/login", { usuario, clave }, { headers: { "cf-connecting-ip": ip } });

describe("login", () => {
  it("sin sesión la API responde 401", async () => {
    expect((await llamar("GET", "/insumos")).status).toBe(401);
  });

  it("usuario o clave vacíos se rechazan siempre (no cuentan como intento)", async () => {
    const r = await login(ipAzar(), "", "");
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/Ingresa usuario y contraseña/);
  });

  it("avisa cuántos intentos quedan y bloquea al quinto fallo, incluso con la clave correcta", async () => {
    const ip = ipAzar();
    const { usuario, clave } = credenciales();

    const r1 = await login(ip, usuario, "mala");
    expect(r1.status).toBe(401);
    expect(r1.body.error).toMatch(/Te quedan 4 intentos/);

    for (let i = 0; i < 3; i++) await login(ip, usuario, "mala");
    const r5 = await login(ip, usuario, "mala");
    expect(r5.body.error).toMatch(/bloqueado/);

    const bloqueado = await login(ip, usuario, clave);
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.error).toMatch(/Espera \d+ minutos?/);
  });

  it("el bloqueo es por IP: otra IP puede ingresar", async () => {
    const { usuario, clave } = credenciales();
    expect((await login(ipAzar(), usuario, clave)).status).toBe(200);
  });

  it("un ingreso correcto limpia los fallos previos de esa IP", async () => {
    const ip = ipAzar();
    const { usuario, clave } = credenciales();
    for (let i = 0; i < 3; i++) await login(ip, usuario, "mala");
    expect((await login(ip, usuario, clave)).status).toBe(200);
    expect((await login(ip, usuario, "mala")).body.error).toMatch(/Te quedan 4 intentos/);
  });
});
