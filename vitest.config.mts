import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Con Postgres real todas las pruebas comparten una base: los archivos corren de a uno.
  test: { environment: "node", include: ["tests/**/*.test.ts"], fileParallelism: !process.env.DATABASE_URL },
});
