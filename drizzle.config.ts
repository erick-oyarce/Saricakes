import { defineConfig } from "drizzle-kit";

// Solo se usa para generar las migraciones SQL a partir del esquema.
// Las migraciones se aplican con wrangler (npm run db:migrate:local / :remote).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/worker/db/schema.ts",
  out: "./migrations",
});
