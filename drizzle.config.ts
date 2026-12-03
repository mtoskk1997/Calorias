import { mkdirSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL;
const pgliteDir = process.env.PGLITE_DIR ?? "./data/pglite";
if (!url) mkdirSync(pgliteDir, { recursive: true });

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  ...(url
    ? { dbCredentials: { url } }
    : { driver: "pglite", dbCredentials: { url: pgliteDir } }),
});
