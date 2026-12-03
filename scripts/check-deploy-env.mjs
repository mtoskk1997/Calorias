// Corre antes del build en Vercel: frena el despliegue con un mensaje claro si falta configuración.
if (process.env.VERCEL) {
  const missing = [];
  if (!process.env.DATABASE_URL)
    missing.push("DATABASE_URL — conectá la base: pestaña Storage → Create Database → Neon");
  if (!process.env.BETTER_AUTH_SECRET)
    missing.push("BETTER_AUTH_SECRET — agregala en Settings → Environment Variables");
  if (missing.length) {
    console.error("\nFalta configuración para desplegar:\n- " + missing.join("\n- ") + "\nDespués: Deployments → Redeploy.\n");
    process.exit(1);
  }
}
