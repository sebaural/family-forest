import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);

// Validate environment variables at build and startup.
await jiti.import("./src/env.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    typedRoutes: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // These addresses hold private tokens or tree ids, so the next page never gets the full
      // address as its referrer (analytics would report it). Later rules win.
      ...["/invite/:path*", "/join/:path*", "/auth/:path*", "/tree/:path*"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "strict-origin" }],
      })),
    ];
  },
};

export default nextConfig;
