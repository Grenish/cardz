import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Render the wall and cards before sending headers. A partial shell hides the
  // links without JS and commits a 200 even if the card no longer exists.
  cacheComponents: false,
  // PGlite loads its WASM from disk; keep it out of the server bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "x-content-type-options", value: "nosniff" },
        { key: "referrer-policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    // Uploaded pictures set a stricter policy of their own.
    { source: "/((?!api/assets/).*)", headers: [{ key: "content-security-policy", value: "frame-ancestors 'self'" }] },
    { source: "/swatch/:path*", headers: [{ key: "cache-control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
};

export default nextConfig;
