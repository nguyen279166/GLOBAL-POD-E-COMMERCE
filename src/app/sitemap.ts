import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function siteOrigin() {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "https://www.stackwearstudio.com").origin;
  } catch {
    return "https://www.stackwearstudio.com";
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const baseEntries: MetadataRoute.Sitemap = [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    ...["shipping", "refund", "privacy", "terms"].map((slug) => ({
      url: `${origin}/policies/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];

  try {
    const sellable = { inStock: true, ...(process.env.COMMERCE_MODE === "provider" ? { sku: { startsWith: "PRINTIFY-" } } : {}) };
    const products = await db().product.findMany({
      where: { isActive: true, variants: { some: sellable } },
      select: { slug: true },
      orderBy: { createdAt: "asc" },
    });
    return [
      ...baseEntries,
      ...products.map(({ slug }) => ({
        url: `${origin}/products/${slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.85,
      })),
    ];
  } catch {
    return baseEntries;
  }
}
