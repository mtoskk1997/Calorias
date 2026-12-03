import "server-only";
import * as schema from "./schema";

/**
 * Sin DATABASE_URL → PGlite (PostgreSQL embebido) guardado en PGLITE_DIR (por defecto ./data/pglite).
 * Con DATABASE_URL → PostgreSQL remoto (p. ej. Supabase). Mismo esquema y mismas migraciones.
 */
async function createDb() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { default: postgres } = await import("postgres");
    // prepare: false es necesario con el pooler de Supabase (modo transaction).
    return drizzle(postgres(url, { prepare: false }), { schema });
  }
  const { drizzle } = await import("drizzle-orm/pglite");
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdirSync } = await import("node:fs");
  const dir = process.env.PGLITE_DIR ?? "./data/pglite";
  mkdirSync(dir, { recursive: true });
  return drizzle(new PGlite(dir), { schema });
}

type Db = Awaited<ReturnType<typeof createDb>>;

// Una sola instancia por proceso (evita abrir PGlite dos veces con el recargado en caliente).
const globalForDb = globalThis as unknown as { db?: Db };
export const db: Db = globalForDb.db ?? (await createDb());
if (process.env.NODE_ENV !== "production") globalForDb.db = db;
