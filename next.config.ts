import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La demo sin base de datos lee el esquema al iniciar: hay que incluirlo en el paquete de cada función.
  outputFileTracingIncludes: { "/**": ["./db/schema.sql"] },
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
