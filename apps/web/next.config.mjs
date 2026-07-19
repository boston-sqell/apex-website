import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The shared validator ships as TypeScript source; let Next transpile it.
  transpilePackages: ["@apex/iso6346"],
  // Pin the monorepo root so file tracing ignores stray parent lockfiles.
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

export default nextConfig;
