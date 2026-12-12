import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/agent": ["./lib/ai/prompts/**/*.md"],
    "/api/extract": ["./lib/ai/prompts/**/*.md"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    const map: Array<[string, string]> = [
      ["/app/log", "/app/cover/log"],
      ["/app/home", "/app/cover/notes"],
      ["/app/home/:applianceId", "/app/cover/notes/:applianceId"],
      ["/app/home/:applianceId/show", "/app/cover/notes/:applianceId/show"],
      ["/app/help", "/app/cover/help"],
      ["/app/cases", "/app/cover/cases"],
      ["/app/cases/:id", "/app/cover/cases/:id"],
      ["/app/settings", "/app/cover/settings"],
      ["/app/services/:id/edit", "/app/cover/services/:id/edit"],
    ];
    return map.map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
