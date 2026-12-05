import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "geolocation=(), camera=(), microphone=(self)" },
      ],
    }, { source: "/help", headers: [{ key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(self)" }] }, { source: "/map", headers: [{ key: "Referrer-Policy", value: "strict-origin" }] }, ...["/help", "/calendar", "/workspace/:path*", "/survivor", "/admin/:path*", "/action-taker/:path*", "/sign-in/:path*", "/login", "/admin/login", "/action-taker/login", "/auth/:path*"].map(source => ({
      source,
      headers: [
        { key: "Cache-Control", value: "private, no-store, max-age=0" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }))];
  },
};
export default config;





