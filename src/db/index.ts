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
    // prepare: false es necesario con poolers en modo transaction (Supabase, Neon).
    // En serverless (Vercel) cada instancia abre su propio pool: conviene que sea chico.
    const max = Number(process.env.DATABASE_POOL_MAX ?? 5);
    return drizzle(postgres(url, { prepare: false, max }), { schema });
  }
  const { drizzle } = await import("drizzle-orm/pglite");
  const { PGlite } = await import("@electric-sql/pglite");
  // El build de Next usa varios procesos a la vez y PGlite no admite eso sobre una carpeta.
  // En el build no se leen datos, así que alcanza con una base vacía en memoria.
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return drizzle(new PGlite(), { schema });
  }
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
