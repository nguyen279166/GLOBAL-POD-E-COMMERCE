import type { MetadataRoute } from "next";

function siteOrigin() {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "https://www.stackwearstudio.com").origin;
  } catch {
    return "https://www.stackwearstudio.com";
  }
}

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api", "/cart", "/checkout", "/order", "/go"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
