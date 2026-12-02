import { randomUUID } from "node:crypto";
import type { NextConfig } from "next";

const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : null;
const supabaseSocketOrigin = supabaseOrigin?.replace(/^http/, "ws");
const appRelease = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || randomUUID();

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_RELEASE: appRelease },
  async headers() {
    return [
      {
        // PWA assets: always revalidate so icon/manifest changes reach users immediately
        source:
          "/(sw\\.js|manifest\\.json|favicon\\.png|apple-touch-icon\\.png|icon-.*\\.png|icon-badge\\.png)",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        source: "/sw.js",
        headers: [{ key: "X-App-Release", value: appRelease }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              process.env.NODE_ENV === "development"
                ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
                : "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              `img-src 'self' data: blob: ${supabaseOrigin ?? "https://*.supabase.co"}`,
              "font-src 'self'",
              `connect-src 'self' ${supabaseOrigin ?? "https://*.supabase.co"} ${supabaseSocketOrigin ?? "wss://*.supabase.co"}`,
              "object-src 'none'",
              "worker-src 'self'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
