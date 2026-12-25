import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  transpilePackages: ["pdfjs-dist"],
  devIndicators: false,
  ...(process.env.RUTA_MATERIAS_PREVIEW === "1" ? { distDir: ".next-materias" } : {}),
};

export default nextConfig;
