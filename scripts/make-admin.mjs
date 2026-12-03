// Uso: npm run admin:grant -- persona@ejemplo.com
// Usa DATABASE_URL si está definida; si no, la base PGlite local.
// Con PGlite, detené la app antes: PGlite no admite dos procesos sobre la misma carpeta.
import { existsSync } from "node:fs";

const email = process.argv[2];
if (!email) {
  console.error("Uso: npm run admin:grant -- <email>");
  process.exit(1);
}

const sql = `update "user" set role = 'admin' where email = $1 returning email`;
let rows;
if (process.env.DATABASE_URL) {
  const { default: postgres } = await import("postgres");
  const client = postgres(process.env.DATABASE_URL, { prepare: false });
  rows = await client.unsafe(sql, [email]);
  await client.end();
} else {
  const dir = process.env.PGLITE_DIR ?? "./data/pglite";
  if (!existsSync(dir)) {
    console.error(`No existe la base local en ${dir}. Corré npm run db:migrate primero.`);
    process.exit(1);
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(dir);
  rows = (await db.query(sql, [email])).rows;
  await db.close();
}

if (rows.length === 0) {
  console.error(`No hay ningún usuario con el email ${email}. Registrate primero en la app.`);
  process.exit(1);
}
console.log(`${email} ahora es administrador.`);
