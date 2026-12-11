import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { storefrontOrigin } from "@/lib/storefront-seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseEntries: MetadataRoute.Sitemap = [
    { url: `${storefrontOrigin}/`, changeFrequency: "weekly", priority: 1 },
    ...["shipping", "refund", "privacy", "terms"].map((slug) => ({
      url: `${storefrontOrigin}/policies/${slug}`,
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
        url: `${storefrontOrigin}/products/${slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.85,
      })),
    ];
  } catch {
    return baseEntries;
  }
}
