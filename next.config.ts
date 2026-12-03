import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite carga archivos WASM propios; no debe pasar por el bundler.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
