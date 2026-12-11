import type { MetadataRoute } from "next";
import { storefrontOrigin } from "@/lib/storefront-seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api", "/cart", "/checkout", "/order", "/go"],
      },
    ],
    sitemap: `${storefrontOrigin}/sitemap.xml`,
  };
}
