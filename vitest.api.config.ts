import { defineConfig } from "vitest/config";
import { alias, root } from "./vitest.config.ts";

// Pruebas de integración de la API. Requieren el servidor corriendo (npm run dev) y usan
// las credenciales de .dev.vars. Crean sus propios datos con prefijo "TEST " y los borran al final.
// Otra URL:  API_URL=http://localhost:4173 npm run test:api
export default defineConfig({
  root,
  resolve: { alias },
  test: {
    include: ["tests/api/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false, // comparten la base de datos
  },
});
