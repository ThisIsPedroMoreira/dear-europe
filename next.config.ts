import type { NextConfig } from "next";
const policy = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'" +
    (process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"),
  "connect-src 'self'" + (process.env.NODE_ENV === "production" ? "" : " ws:"),
].join("; ");
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingIncludes: {
    "/api/*": ["./public/data/projects.json.gz"],
    "/mcp": ["./public/data/projects.json.gz"],
  },
  async rewrites() {
    return [{ source: "/", destination: "/en" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          { key: "Content-Security-Policy", value: policy },
        ],
      },
    ];
  },
};
export default config;
