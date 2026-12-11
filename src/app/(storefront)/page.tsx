import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { HeroMarquee } from "@/components/storefront/hero-marquee";
import { HomeMotion } from "@/components/storefront/home-motion";
import { ProductCard, type ProductSwatch } from "@/components/storefront/product-card";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { toCents } from "@/lib/pricing";
import { productEditorial } from "@/lib/product-editorial";
import { cardPreviewImages } from "@/lib/product-mockups";

const FEATURED_SLUG = "vibe-coded-in-production-t-shirt-software-developer-typography";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  // Provider storefronts list the synced catalog, not seeded placeholder listings.
  const sellable = { inStock: true, ...(env().COMMERCE_MODE === "provider" ? { sku: { startsWith: "PRINTIFY-" } } : {}) };
  const products = await db().product.findMany({
    where: { isActive: true, variants: { some: sellable } },
    orderBy: { createdAt: "asc" },
    include: {
      variants: {
        where: sellable,
        orderBy: { priceUsd: "asc" },
        select: { color: true, colorHex: true, inStock: true, priceUsd: true, providerVariantId: true },
      },
    },
  });

  const featuredProduct = products.find((product) => product.slug === FEATURED_SLUG);
  const pieceCount = String(products.length).padStart(2, "0");

  return <HomeMotion>
    <section className="relative isolate flex min-h-[30rem] w-full overflow-hidden bg-neutral-950 text-white md:min-h-[37rem] md:max-h-[44rem]">
      <Image src="/products/printify/no-deploys/6.webp" alt="" fill priority sizes="100vw" className="animate-hero-drift object-cover object-[56%_12%] md:object-[center_12%]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1px)] [background-size:24px_24px] opacity-25" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/25 md:bg-gradient-to-r md:from-black/82 md:via-black/48 md:to-black/15" />

      <div className="shell relative z-10 flex w-full flex-col justify-end py-12 sm:py-16 md:flex-row md:items-end md:justify-between md:py-20">
        <div className="max-w-xl">
          <div data-hero-reveal className="inline-flex items-center gap-2 border border-white/20 bg-neutral-950/65 px-3 py-1.5 font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-100 uppercase backdrop-blur-sm">
            <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-lime-300 motion-safe:animate-pulse" />
            <span>Drop 001 // Live now</span>
          </div>

          <h1 data-hero-reveal className="mt-5 text-4xl font-black tracking-tight sm:text-5xl md:text-6xl md:leading-[1.03]">
            Made for people who ship.
          </h1>

          <p data-hero-reveal className="mt-4 max-w-md text-base leading-relaxed text-neutral-200 sm:text-lg">
            Minimalist graphic tees and hoodies for late deploys, quiet fronts, and honest backs. Printed to order.
          </p>

          <div data-hero-reveal className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#collection" className="group inline-flex items-center gap-2.5 bg-white px-5 py-3 text-sm font-bold tracking-tight text-neutral-950 transition-colors hover:bg-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950">
              <span>Shop Drop 001</span>
              <ArrowDownRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </a>
            {featuredProduct && <Link href={`/products/${featuredProduct.slug}`} className="group inline-flex items-center gap-2 border border-white/30 bg-neutral-950/55 px-4 py-3 font-mono text-xs font-semibold tracking-[0.12em] text-white uppercase backdrop-blur-sm transition-colors hover:border-white hover:bg-white/10">
              <span>Vibe Coded Tee</span>
              <ArrowUpRight aria-hidden="true" className="size-3.5 text-lime-300 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>}
          </div>
        </div>

        <aside data-hero-reveal aria-label="Drop 001 release details" className="mt-8 hidden border border-white/15 bg-neutral-950/65 px-5 py-4 font-mono text-xs backdrop-blur-md md:block">
          <dl className="grid grid-cols-3 gap-6">
            <div>
              <dt className="text-[10px] tracking-[0.16em] text-neutral-400 uppercase">Release</dt>
              <dd className="mt-1 font-semibold text-white">DROP-001</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.16em] text-neutral-400 uppercase">Pieces</dt>
              <dd className="mt-1 font-semibold text-lime-300">{pieceCount}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.16em] text-neutral-400 uppercase">Fulfillment</dt>
              <dd className="mt-1 font-semibold text-white">Made to order</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>

    <HeroMarquee />

    <section id="collection" className="shell scroll-mt-24 py-14 sm:py-20">
      <div className="flex flex-col gap-3 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow text-neutral-600 uppercase">Drop 001 // Catalog</p>
          <h2 className="mt-1.5 text-3xl font-black tracking-tight sm:text-4xl">The Dev Collection</h2>
        </div>
        <p className="max-w-xs text-sm text-neutral-600 sm:text-right">
          {products.length} {products.length === 1 ? "piece" : "pieces"} in stock — hover any piece to preview the alternate view.
        </p>
      </div>

      {products.length ? <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product, index) => {
          const editorial = productEditorial[product.slug];
          const swatches: ProductSwatch[] = [];
          const seenColors = new Set<string>();
          for (const variant of product.variants) {
            if (!seenColors.has(variant.color)) {
              seenColors.add(variant.color);
              swatches.push({ color: variant.color, hex: variant.colorHex });
            }
          }
          const [coverImage, hoverImage] = cardPreviewImages(product.images, product.variants, editorial?.coverColor);
          const label = [editorial?.type, `${swatches.length} ${swatches.length === 1 ? "color" : "colors"}`].filter(Boolean).join(" · ");
          return <ProductCard
            key={product.id}
            slug={product.slug}
            title={editorial?.name ?? product.title}
            label={label}
            index={index}
            image={coverImage}
            hoverImage={hoverImage}
            priceCents={toCents(product.variants[0].priceUsd)}
            swatches={swatches}
          />;
        })}
      </div> : <p className="mt-8 border border-dashed p-8 text-sm text-neutral-600">No active products are synced yet. Run the catalog sync to publish products.</p>}
    </section>

    <section aria-label="How Stackwear works" className="border-t border-neutral-200 bg-[#f5f4ef]">
      <div className="shell grid gap-8 py-14 sm:grid-cols-3 sm:gap-10 sm:py-16">
        <article data-pillar-reveal className="border-t border-neutral-950/15 pt-5">
          <p className="font-mono text-xs font-semibold tracking-[0.16em] text-neutral-600 uppercase">01 // Printed to order</p>
          <h3 className="mt-2 text-lg font-bold tracking-tight text-neutral-950">Zero deadstock</h3>
          <p className="mt-2 text-sm leading-relaxed text-neutral-700">Every tee and hoodie is printed fresh after checkout. Typical production takes 2–4 business days before dispatch.</p>
        </article>

        <article data-pillar-reveal className="border-t border-neutral-950/15 pt-5">
          <p className="font-mono text-xs font-semibold tracking-[0.16em] text-neutral-600 uppercase">02 // International shipping</p>
          <h3 className="mt-2 text-lg font-bold tracking-tight text-neutral-950">31 countries supported</h3>
          <p className="mt-2 text-sm leading-relaxed text-neutral-700">$4.99 flat standard shipping, or free on orders $50+ across the US, Canada, UK, Australia, and EU. <Link href="/policies/shipping" className="font-medium text-neutral-950 underline underline-offset-4">Shipping details</Link></p>
        </article>

        <article data-pillar-reveal className="border-t border-neutral-950/15 pt-5">
          <p className="font-mono text-xs font-semibold tracking-[0.16em] text-neutral-600 uppercase">03 // 30-day guarantee</p>
          <h3 className="mt-2 text-lg font-bold tracking-tight text-neutral-950">Quality backed</h3>
          <p className="mt-2 text-sm leading-relaxed text-neutral-700">If your piece arrives damaged, misprinted, or different from what you ordered, we replace or refund it. <Link href="/policies/refund" className="font-medium text-neutral-950 underline underline-offset-4">Returns policy</Link></p>
        </article>
      </div>
    </section>
  </HomeMotion>;
}
