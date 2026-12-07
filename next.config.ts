import type { NextConfig } from "next";

const config: NextConfig = {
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
