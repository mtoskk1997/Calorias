import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite carga archivos WASM propios; no debe pasar por el bundler.
  serverExternalPackages: ["@electric-sql/pglite"],
  // La foto del plato se achica en el navegador (~300 KB); el límite por defecto (1 MB) queda justo.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
