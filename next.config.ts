import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_ESTAMPA_ENTORNO: process.env.VERCEL_ENV || "local" },
};

export default nextConfig;
