import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight } from "lucide-react";
import { HomeMotion } from "@/components/storefront/home-motion";
import { ProductCard } from "@/components/storefront/product-card";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { toCents } from "@/lib/pricing";
import { productEditorial } from "@/lib/product-editorial";
import { prioritizeBackCover } from "@/lib/product-mockups";

export default async function Home() {
  // Provider storefronts list the synced catalog, not seeded placeholder listings.
  const sellable = { inStock: true, ...(env().COMMERCE_MODE === "provider" ? { sku: { startsWith: "PRINTIFY-" } } : {}) };
  const products = await db().product.findMany({ where: { isActive: true, variants: { some: sellable } }, orderBy: { createdAt: "asc" }, include: { variants: { where: sellable, orderBy: { priceUsd: "asc" }, select: { color: true, inStock: true, priceUsd: true, providerVariantId: true } } } });
  return <HomeMotion>
    <section className="relative isolate flex min-h-[28rem] w-full overflow-hidden bg-neutral-950 text-white md:aspect-video md:max-h-[42rem]">
      <Image src="/products/printify/no-deploys/6.webp" alt="" fill priority sizes="100vw" className="scale-[1.01] object-cover object-[54%_10%] blur-[1px] md:object-[center_10%]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,.92),rgba(0,0,0,.76)_31%,rgba(0,0,0,.16)_63%,transparent)] md:bg-[linear-gradient(90deg,rgba(0,0,0,.85),rgba(0,0,0,.72)_28%,rgba(0,0,0,.18)_63%,rgba(0,0,0,.04))]" />
      <div className="shell relative flex min-h-full items-end pt-56 pb-6 md:items-center md:py-12">
        <div className="w-full md:max-w-[42%]">
          <p className="eyebrow text-neutral-200">DROP 001 / THE DEV COLLECTION</p>
          <h1 className="mt-3 max-w-[13ch] text-[clamp(2.5rem,4.4vw,4.25rem)] leading-[1.02] font-semibold tracking-[-0.055em] text-balance">Made for people who ship.</h1>
          <p className="mt-3 max-w-[29ch] text-sm leading-relaxed text-neutral-100 sm:text-base">Graphic tees and hoodies for life between deploys.</p>
          <Link href="#collection" className="mt-3 inline-flex min-h-11 items-center gap-3 text-sm font-semibold underline decoration-white/60 underline-offset-5 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:mt-5">Shop Drop 001 <ArrowDownRight aria-hidden="true" className="size-4" /></Link>
        </div>
      </div>
    </section>
    <section id="collection" aria-labelledby="collection-title" className="shell scroll-mt-6 pt-9 pb-16 md:pt-12 md:pb-24">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="collection-title" className="text-3xl font-semibold tracking-tight text-neutral-950 md:text-4xl">The Dev Collection</h2>
        <p className="text-sm text-neutral-600">Printed to order</p>
      </div>
      <div className="mt-5 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">{products.map((product) => {
        const editorial = Object.hasOwn(productEditorial, product.slug) ? productEditorial[product.slug] : undefined;
        const [cover] = prioritizeBackCover(product.images, product.variants, editorial?.coverColor);
        return <ProductCard key={product.id} slug={product.slug} title={editorial?.name ?? product.title} image={cover} price={toCents(product.variants[0].priceUsd)} label={editorial?.type ?? "Printed to order"} />;
      })}</div>
      {!products.length && <p className="mt-4 text-sm text-neutral-600">No products are available yet.</p>}
    </section>
  </HomeMotion>;
}
