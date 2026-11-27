import path from "node:path";
import type { NextConfig } from "next";

// @coinbase/cdp-sdk (pulled in by wagmi's Base Account connector) imports optional x402 packages
// that aren't installed. We never use them, so point them at a stub.
const x402Stub = "./lib/stubs/x402.js";

const nextConfig: NextConfig = {
  turbopack: {
    // web/ is its own app (Vercel root = web); don't let Next pick the hardhat repo root
    root: path.join(__dirname),
    resolveAlias: {
      "@x402/core/client": x402Stub,
      "@x402/evm": x402Stub,
      "@x402/evm/exact/client": x402Stub,
      "@x402/evm/upto/client": x402Stub,
      "@x402/svm/exact/client": x402Stub,
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
