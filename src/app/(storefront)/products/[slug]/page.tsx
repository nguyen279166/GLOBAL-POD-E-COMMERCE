import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductDetails } from "@/components/storefront/product-details";
import { VariantSelector } from "@/components/storefront/variant-selector";
import { db } from "@/lib/db";
import { etsyListingUrl } from "@/lib/analytics";
import { env } from "@/lib/env";
import { formatCents, FREE_SHIPPING_CENTS, STANDARD_SHIPPING_CENTS, toCents } from "@/lib/pricing";
import { productEditorial } from "@/lib/product-editorial";
import { cardPreviewImages, prioritizeBackCover } from "@/lib/product-mockups";

const sizeChart = z.array(z.object({ size: z.string(), width: z.number(), length: z.number() }));

async function loadProduct(slug: string) {
  const product = await db().product.findUnique({
    where: { slug, isActive: true },
    include: { variants: { orderBy: [{ color: "asc" }, { priceUsd: "asc" }, { sku: "asc" }] } },
  });
  if (!product) return null;
  const catalogVariants = env().COMMERCE_MODE === "provider"
    ? product.variants.filter(({ sku }) => sku.startsWith("PRINTIFY-"))
    : product.variants;
  if (!catalogVariants.length) return null;
  return { product, catalogVariants };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadProduct(slug);
  if (!loaded) return { title: "Product not found" };
  const { product, catalogVariants } = loaded;
  const editorial = Object.hasOwn(productEditorial, slug) ? productEditorial[slug] : undefined;
  const displayName = editorial?.name ?? product.title;
  const description = editorial?.intro
    ? `${displayName} — ${editorial.intro} Printed to order by _STACKWEAR.`
    : `${displayName}. Printed to order by _STACKWEAR.`;
  const images = prioritizeBackCover(
    product.images,
    catalogVariants.map(({ color, inStock, providerVariantId }) => ({ color, inStock, providerVariantId })),
    editorial?.coverColor,
  );
  const cover = images[0];
  return {
    title: displayName,
    description,
    openGraph: {
      type: "website",
      title: `${displayName} | _STACKWEAR`,
      description,
      ...(cover ? { images: [{ url: cover, alt: displayName }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${displayName} | _STACKWEAR`,
      description,
      ...(cover ? { images: [cover] } : {}),
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loaded = await loadProduct(slug);
  if (!loaded) notFound();
  const { product, catalogVariants } = loaded;
  const variants = catalogVariants.map(({ id, color, colorHex, size, priceUsd, inStock, providerVariantId }) => ({
    id, color, colorHex, size, priceCents: toCents(priceUsd), inStock, providerVariantId,
  }));
  const editorial = Object.hasOwn(productEditorial, slug) ? productEditorial[slug] : undefined;
  const images = prioritizeBackCover(product.images, variants, editorial?.coverColor);
  const hasEtsyListing = slug === "vibe-coded-in-production-t-shirt-software-developer-typography" && Boolean(etsyListingUrl());

  const sellable = { inStock: true, ...(env().COMMERCE_MODE === "provider" ? { sku: { startsWith: "PRINTIFY-" } } : {}) };
  const related = await db().product.findMany({
    where: { isActive: true, slug: { not: slug }, variants: { some: sellable } },
    orderBy: { createdAt: "asc" },
    take: 3,
    include: {
      variants: {
        where: sellable,
        orderBy: { priceUsd: "asc" },
        select: { color: true, colorHex: true, inStock: true, priceUsd: true, providerVariantId: true },
      },
    },
  });

  const inStockVariants = variants.filter((v) => v.inStock);
  const prices = (inStockVariants.length ? inStockVariants : variants).map((v) => v.priceCents);
  const lowPrice = (Math.min(...prices) / 100).toFixed(2);
  const highPrice = (Math.max(...prices) / 100).toFixed(2);
  const displayName = editorial?.name ?? product.title;
  const appUrl = env().NEXT_PUBLIC_APP_URL;
  const productUrl = new URL(`/products/${slug}`, appUrl).href;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: displayName,
    description: editorial?.intro ?? product.description,
    image: images.slice(0, 4).map((src) => new URL(src, appUrl).href),
    brand: { "@type": "Brand", name: "_STACKWEAR" },
    offers: {
      "@type": "AggregateOffer",
      url: productUrl,
      priceCurrency: "USD",
      lowPrice,
      highPrice,
      offerCount: variants.length,
      availability: inStockVariants.length ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <section className="shell py-6 sm:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c") }}
      />
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-neutral-600">
        <Link className="transition-colors hover:text-neutral-950 hover:underline underline-offset-4" href="/#collection">
          ← Drop 001
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-mono text-neutral-700">{displayName}</span>
      </nav>

      <VariantSelector
        slug={slug}
        title={product.title}
        editorial={editorial && { name: editorial.name, type: editorial.type, intro: editorial.intro }}
        images={images}
        variants={variants}
        chart={sizeChart.safeParse(product.sizeChartJson).data ?? []}
      >
        <p className="mt-2 text-sm text-neutral-700">
          Standard shipping: {formatCents(STANDARD_SHIPPING_CENTS)}, free on {formatCents(FREE_SHIPPING_CENTS)}+ in merchandise (USD).{" "}
          <Link className="underline underline-offset-2" href="/policies/shipping">Shipping destinations</Link> ·{" "}
          <Link className="underline underline-offset-2" href="/policies/refund">Returns</Link>
        </p>
        {hasEtsyListing && (
          <p className="mt-3 text-sm text-neutral-700">
            <a className="font-medium underline underline-offset-2" href="/go/etsy">Also available on Etsy</a> — prices, shipping and returns may differ.
          </p>
        )}
        <ProductDetails details={editorial?.details} care={editorial?.care} description={product.description} />
      </VariantSelector>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-20 border-t border-neutral-200 pt-12 sm:mt-24 sm:pt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-neutral-600">
                _MORE_FROM_DROP_001
              </p>
              <h2 id="related-heading" className="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
                Complete the rotation
              </h2>
            </div>
            <Link href="/#collection" className="font-mono text-xs uppercase tracking-[0.16em] text-neutral-600 underline underline-offset-4 transition-colors hover:text-neutral-950">
              View all pieces
            </Link>
          </div>
          <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item, idx) => {
              const itemEditorial = Object.hasOwn(productEditorial, item.slug) ? productEditorial[item.slug] : undefined;
              const [coverImage, hoverImage] = cardPreviewImages(item.images, item.variants, itemEditorial?.coverColor);
              const swatches = Array.from(
                new Map(item.variants.map((v) => [v.color, { color: v.color, hex: v.colorHex }])).values(),
              );
              return (
                <ProductCard
                  key={item.id}
                  slug={item.slug}
                  title={itemEditorial?.name ?? item.title}
                  label={itemEditorial?.type}
                  image={coverImage}
                  hoverImage={hoverImage}
                  priceCents={toCents(item.variants[0].priceUsd)}
                  swatches={swatches}
                  index={idx}
                />
              );
            })}
          </div>
        </section>
      )}
    </section>
  );
}
