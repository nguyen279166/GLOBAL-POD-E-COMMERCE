import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { VariantSelector } from "@/components/storefront/variant-selector";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { toCents } from "@/lib/pricing";

const sizeChart = z.array(z.object({ size: z.string(), width: z.number(), length: z.number() }));

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await db().product.findUnique({ where: { slug, isActive: true }, include: { variants: { orderBy: [{ color: "asc" }, { priceUsd: "asc" }, { sku: "asc" }] } } });
  if (!product) notFound();
  const catalogVariants = env().COMMERCE_MODE === "provider" ? product.variants.filter(({ sku }) => sku.startsWith("PRINTIFY-")) : product.variants;
  if (!catalogVariants.length) notFound();
  const variants = catalogVariants.map(({ id, color, colorHex, size, priceUsd, inStock, providerVariantId }) => ({ id, color, colorHex, size, priceCents: toCents(priceUsd), inStock, providerVariantId }));
  return <section className="shell py-8 sm:py-12"><Link className="mb-5 inline-block text-sm underline" href="/#collection">← All tees</Link><VariantSelector slug={slug} title={product.title} description={product.description} images={product.images} variants={variants} chart={sizeChart.safeParse(product.sizeChartJson).data ?? []} /></section>;
}
