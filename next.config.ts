import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ] },
      { source: "/order/:path*", headers: [
        { key: "Cache-Control", value: "private, no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ] },
    ];
  },
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: { "/policies/*": ["./POLICY_TEMPLATES.md"] },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images-api.printify.com", pathname: "/mockup/**" },
      { protocol: "https", hostname: "images.printify.com", pathname: "/**" },
      { protocol: "https", hostname: "d123s6f1z9g2wk.cloudfront.net", pathname: "/files/**" },
    ],
  },
};

export default config;
