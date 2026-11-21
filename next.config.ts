import type { NextConfig } from "next";

/**
 * Next.js configuration for Alfred.
 *
 * - Tailwind CSS v4 is compiled through the Turbopack loader (no PostCSS config needed).
 * - Cache Components is intentionally NOT enabled: Alfred is a local, single-user app that
 *   reads its JSON data file on every request, so the simpler "dynamic by default" model is used.
 *   See docs/ARCHITECTURE.md → "Rendering model".
 */
const nextConfig: NextConfig = {
  devIndicators: false,
  // The Windows app packages a self-contained server (npm run package:windows sets ALFRED_STANDALONE=1).
  output: process.env.ALFRED_STANDALONE === "1" ? "standalone" : undefined,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
