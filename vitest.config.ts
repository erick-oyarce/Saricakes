import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

// Config aparte de vite.config.ts: las pruebas no necesitan el plugin de Cloudflare ni React.
//   npm test          → pruebas unitarias (lógica de negocio en src/shared y formatos)
//   npm run test:api  → pruebas de la API contra el servidor local (ver vitest.api.config.ts)

// En Windows, si la terminal está en "c:\…" (minúscula, como suele abrir VS Code) y vitest
// trabaja con "C:\…", Node carga vitest dos veces y todas las suites fallan con
// "Cannot read properties of undefined (reading 'config')". Se normaliza la letra de unidad.
const ruta = (rel: string) => fileURLToPath(new URL(rel, import.meta.url)).replace(/^[a-z]:/, (d) => d.toUpperCase());

// Nota: en Git Bash, si se entra con "cd /c/…", Node igual ve "c:\" y falla; usar PowerShell/cmd
// (terminal por defecto de VS Code) o entrar con  cd "C:/Users/…".
export const root = ruta(".");
export const alias = {
  "@": ruta("./src/web"),
  "@shared": ruta("./src/shared"),
};

export default defineConfig({
  root,
  resolve: { alias },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
