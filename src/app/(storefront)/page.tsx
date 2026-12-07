import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight } from "lucide-react";
import { HomeMotion } from "@/components/storefront/home-motion";
import { ProductCard } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { toCents } from "@/lib/pricing";

const container = "mx-auto w-full max-w-7xl px-6";
const guarantees = ["100% Cotton", "Printed in USA/EU", "30-Day Quality Guarantee"];

export default async function Home() {
  // Provider storefronts list the synced catalog, not seeded placeholder listings.
  const sellable = { inStock: true, ...(env().COMMERCE_MODE === "provider" ? { sku: { startsWith: "PRINTIFY-" } } : {}) };
  const products = await db().product.findMany({ where: { isActive: true, variants: { some: sellable } }, orderBy: { createdAt: "asc" }, include: { variants: { where: sellable, orderBy: { priceUsd: "asc" }, take: 1 } } });
  return <HomeMotion>
    <section className="relative isolate overflow-hidden bg-[#e9dfcc] bg-[radial-gradient(ellipse_at_top_left,#f7f0e2,transparent_68%),linear-gradient(135deg,#eee5d5,#d8c8ad)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[url('/brand/paper-grain.svg')] mix-blend-multiply opacity-60" />
      <div className={`${container} grid items-center gap-9 pt-14 pb-9 md:grid-cols-[1.05fr_1fr] md:gap-8 md:py-14 lg:gap-14 lg:py-16`}>
        <div className="md:py-6">
          <p data-hero-intro className="flex items-center gap-3 text-[0.6875rem] font-semibold uppercase tracking-[0.22em] text-[#514d41]"><span aria-hidden="true" className="h-px w-8 bg-current" />The Dev Collection · Drop 001</p>
          <h1 data-hero-intro className="mt-5 max-w-[13ch] text-[clamp(2.625rem,6.8vw,5rem)] leading-[0.99] font-bold tracking-[-0.058em] text-[#1e2119]">Everyday tees for people who ship.</h1>
          <p data-hero-intro className="mt-5 max-w-sm text-base leading-relaxed text-[#4e4b40] md:mt-6 md:text-lg">Quiet graphics and nothing extra. Printed to order.</p>
          <div data-hero-intro className="mt-7 md:mt-9">
            <Button asChild size="lg" className="h-12 gap-3 rounded-[0.375rem] bg-[#23261c] px-6 text-sm font-medium text-white hover:bg-[#383d2f]"><Link href="#collection">Shop the collection <ArrowDownRight aria-hidden="true" /></Link></Button>
          </div>
        </div>
        <figure className="relative isolate aspect-[4/3] overflow-hidden rounded-md border border-[#6f624a]/20 bg-[#b2a48b] bg-[radial-gradient(ellipse_at_34%_16%,#dfd3ba_0%,#b6a78b_55%,#8c7c60_100%)] md:aspect-[1.15]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[url('/brand/paper-grain.svg')] mix-blend-multiply" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[7%] top-[11%] h-[76%] rounded-full border border-[#fbf0d8]/35" />
          <div data-hero-art className="absolute inset-x-[3%] top-0 bottom-[3%]">
            <Image src="/brand/drop-001-tee.svg" alt="Black Works on My Machine graphic tee" fill priority sizes="(min-width: 1280px) 560px, (min-width: 768px) 48vw, 100vw" className="object-contain drop-shadow-[10px_14px_11px_rgba(36,29,18,0.36)]" />
          </div>
          <figcaption className="absolute inset-x-3 bottom-3 flex justify-between gap-2 border-t border-[#352e22]/25 pt-2 text-[0.625rem] font-semibold uppercase tracking-[0.13em] text-[#272319] sm:inset-x-5 sm:bottom-5">The graphic tee <span>Drop No. 001</span></figcaption>
        </figure>
      </div>
    </section>
    <section aria-label="Store guarantees" className="border-y border-[#ddd5c6] bg-[#f7f3eb]">
      <ul className={`${container} flex flex-col gap-2 py-5 text-sm text-neutral-700 sm:flex-row sm:justify-between`}>{guarantees.map((label) => <li key={label}>{label}</li>)}</ul>
    </section>
    <section id="collection" className={`${container} scroll-mt-6 py-20 md:py-28`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-3xl font-bold tracking-tight text-neutral-950 md:text-4xl">Developer tees</h2>
        <p className="text-sm text-neutral-600">Printed to order. Designed to wear on repeat.</p>
      </div>
      <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <ProductCard key={product.id} slug={product.slug} title={product.title} image={product.images[0]} price={toCents(product.variants[0].priceUsd)} material={product.variants[0].sku.startsWith("PRINTIFY-") ? "Printed to order" : "100% Heavyweight Cotton"} />)}</div>
      {!products.length && <p className="mt-4 text-sm text-neutral-600">No tees are available yet.</p>}
    </section>
  </HomeMotion>;
}
