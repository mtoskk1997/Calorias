import "server-only";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** Tipo común a PGlite y postgres-js. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Sin DATABASE_URL → PGlite (PostgreSQL embebido) guardado en PGLITE_DIR (por defecto ./data/pglite).
 * Con DATABASE_URL → PostgreSQL remoto (p. ej. Supabase). Mismo esquema y mismas migraciones.
 */
async function createDb(): Promise<Db> {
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

// Una sola instancia por proceso. Next evalúa este módulo más de una vez (rutas de API, páginas,
// recarga en caliente) y dos instancias de PGlite sobre la misma carpeta no ven los cambios de la
// otra. Se guarda la promesa para que dos evaluaciones simultáneas no abran dos instancias.
const globalForDb = globalThis as unknown as { calorias_db?: Promise<Db> };
globalForDb.calorias_db ??= createDb();
export const db: Db = await globalForDb.calorias_db;
