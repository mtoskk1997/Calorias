import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";

/**
 * URL pública de la app. En Vercel se toma del dominio de producción si no se definió
 * BETTER_AUTH_URL, así no hay que cargarla a mano.
 */
const baseURL =
  process.env.BETTER_AUTH_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined);

/**
 * Orígenes desde los que se aceptan pedidos de login, además de baseURL. En Vercel cada
 * despliegue y cada rama tienen su propia dirección. TRUSTED_ORIGINS admite otros (separados por coma).
 */
const trustedOrigins = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
  .filter(Boolean)
  .map((host) => `https://${host}`)
  .concat(
    (process.env.TRUSTED_ORIGINS ?? "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  );

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  // nextCookies debe ir último.
  plugins: [admin(), nextCookies()],
});
