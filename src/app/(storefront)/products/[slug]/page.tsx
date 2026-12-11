import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductDetails } from "@/components/storefront/product-details";
import { VariantSelector } from "@/components/storefront/variant-selector";
import { db } from "@/lib/db";
import { etsyListingUrl } from "@/lib/analytics";
import { env } from "@/lib/env";
import { formatCents, FREE_SHIPPING_CENTS, STANDARD_SHIPPING_CENTS, toCents, usd } from "@/lib/pricing";
import { productEditorial } from "@/lib/product-editorial";
import { cardPreviewImages, initialProductVariant, prioritizeBackCover } from "@/lib/product-mockups";
import { productSocialImage, socialMetadata, storefrontName, storefrontOrigin } from "@/lib/storefront-seo";

const sizeChart = z.array(z.object({ size: z.string(), width: z.number(), length: z.number() }));

type Props = { params: Promise<{ slug: string }> };

const loadProduct = cache(async (slug: string) => {
  const product = await db().product.findUnique({
    where: { slug, isActive: true },
    include: { variants: { orderBy: [{ color: "asc" }, { priceUsd: "asc" }, { sku: "asc" }] } },
  });
  if (!product) return null;
  const catalogVariants = env().COMMERCE_MODE === "provider"
    ? product.variants.filter(({ sku }) => sku.startsWith("PRINTIFY-"))
    : product.variants;
  if (!catalogVariants.length) return null;
  const editorial = Object.hasOwn(productEditorial, slug) ? productEditorial[slug] : undefined;
  const images = prioritizeBackCover(product.images, catalogVariants, editorial?.coverColor);
  return { product, catalogVariants, editorial, images, initial: initialProductVariant(catalogVariants, images[0]) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadProduct(slug);
  if (!loaded) return { title: "Product not found" };
  const { product, editorial, images, initial } = loaded;
  const displayName = editorial?.name ?? product.title;
  const title = editorial ? `${displayName} — Developer ${editorial.type}` : displayName;
  const description = editorial
    ? `${displayName} is a ${editorial.type.toLowerCase()} from ${storefrontName}. ${editorial.intro} Printed to order.`
    : `${displayName}. Printed to order by ${storefrontName}.`;
  const path = `/products/${product.slug}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    ...socialMetadata({
      title: `${displayName} | ${storefrontName}`,
      description,
      url: path,
      image: productSocialImage(slug, displayName, images[0]),
      twitterTitle: initial?.inStock ? `${displayName} — ${formatCents(toCents(initial.priceUsd))}` : undefined,
    }),
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const loaded = await loadProduct(slug);
  if (!loaded) notFound();
  const { product, catalogVariants, editorial, images, initial } = loaded;
  const variants = catalogVariants.map(({ id, color, colorHex, size, priceUsd, inStock, providerVariantId }) => ({
    id, color, colorHex, size, priceCents: toCents(priceUsd), inStock, providerVariantId,
  }));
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

  const displayName = editorial?.name ?? product.title;
  const productUrl = new URL(`/products/${product.slug}`, storefrontOrigin).href;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: displayName,
    description: editorial?.intro ?? product.description,
    image: images.slice(0, 4).map((src) => new URL(src, storefrontOrigin).href),
    brand: { "@type": "Brand", name: storefrontName },
    offers: initial && {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "USD",
      price: usd(toCents(initial.priceUsd)),
      itemCondition: "https://schema.org/NewCondition",
      availability: initial.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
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
