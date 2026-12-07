import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductDetails } from "@/components/storefront/product-details";
import { VariantSelector } from "@/components/storefront/variant-selector";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { toCents } from "@/lib/pricing";
import { productEditorial } from "@/lib/product-editorial";
import { prioritizeBackCover } from "@/lib/product-mockups";

const sizeChart = z.array(z.object({ size: z.string(), width: z.number(), length: z.number() }));

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await db().product.findUnique({ where: { slug, isActive: true }, include: { variants: { orderBy: [{ color: "asc" }, { priceUsd: "asc" }, { sku: "asc" }] } } });
  if (!product) notFound();
  const catalogVariants = env().COMMERCE_MODE === "provider" ? product.variants.filter(({ sku }) => sku.startsWith("PRINTIFY-")) : product.variants;
  if (!catalogVariants.length) notFound();
  const variants = catalogVariants.map(({ id, color, colorHex, size, priceUsd, inStock, providerVariantId }) => ({ id, color, colorHex, size, priceCents: toCents(priceUsd), inStock, providerVariantId }));
  const editorial = Object.hasOwn(productEditorial, slug) ? productEditorial[slug] : undefined;
  const images = prioritizeBackCover(product.images, variants, editorial?.coverColor);
  return <section className="shell py-6 sm:py-10">
    <Link className="mb-5 inline-block text-sm text-neutral-600 hover:underline" href="/#collection">← Back to the collection</Link>
    <VariantSelector slug={slug} title={product.title} editorial={editorial && { name: editorial.name, type: editorial.type, intro: editorial.intro }} images={images} variants={variants} chart={sizeChart.safeParse(product.sizeChartJson).data ?? []}>
      <ProductDetails details={editorial?.details} care={editorial?.care} description={product.description} />
    </VariantSelector>
  </section>;
}
