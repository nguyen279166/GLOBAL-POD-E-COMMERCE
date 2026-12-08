import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatCents } from "@/lib/pricing";

export type ProductSwatch = {
  color: string;
  hex: string;
};

type ProductCardProps = {
  slug: string;
  title: string;
  label?: string;
  index?: number;
  image?: string;
  hoverImage?: string;
  priceCents: number;
  swatches?: ProductSwatch[];
};

export function ProductCard({ slug, title, label, index, image, hoverImage, priceCents, swatches = [] }: ProductCardProps) {
  const numberLabel = index !== undefined ? String(index + 1).padStart(2, "0") : null;

  return <Link href={`/products/${slug}`} className="group block focus-visible:outline-none">
    <div data-collection-image className="relative aspect-[4/5] overflow-hidden border border-neutral-200/80 bg-[#f3f2ee] transition-colors duration-300 group-hover:border-neutral-400 group-focus-visible:ring-2 group-focus-visible:ring-neutral-950">
      {image && <Image src={image} alt={title} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className={`object-contain p-5 transition-[transform,opacity] duration-500 ease-out sm:p-7 ${hoverImage ? "group-hover:scale-[1.03] group-hover:opacity-0" : "group-hover:scale-[1.04]"}`} />}
      {hoverImage && <Image src={hoverImage} alt="" aria-hidden="true" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-contain p-5 opacity-0 transition-[transform,opacity] duration-500 ease-out sm:p-7 group-hover:scale-[1.04] group-hover:opacity-100" />}
      {numberLabel && <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 border border-neutral-950/10 bg-white/90 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-neutral-800 backdrop-blur-sm">
        {numberLabel}
      </span>}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-3 bottom-3 flex translate-y-2 items-center justify-between bg-neutral-950/92 px-3.5 py-2.5 font-mono text-[11px] font-medium tracking-[0.14em] text-white uppercase opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
        <span>View piece</span>
        <ArrowUpRight className="size-3.5 text-lime-300" />
      </span>
    </div>
    <div className="mt-4 flex items-baseline justify-between gap-3">
      <h3 className="text-base font-bold tracking-tight transition-colors group-hover:text-neutral-700 group-hover:underline underline-offset-4">{title}</h3>
      <p className="shrink-0 font-mono text-sm font-semibold text-neutral-900">{formatCents(priceCents)}</p>
    </div>
    <div className="mt-2 flex items-center justify-between gap-3">
      {label ? <p className="text-xs font-medium tracking-wide text-neutral-600">{label}</p> : <span />}
      {swatches.length > 0 && <div className="flex items-center gap-1.5" aria-label={`Available colors: ${swatches.map((swatch) => swatch.color).join(", ")}`}>
        {swatches.slice(0, 5).map((swatch) => <span key={swatch.color} title={swatch.color} className="inline-block size-3 rounded-full border border-neutral-900/25 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)]" style={{ backgroundColor: swatch.hex }} />)}
        {swatches.length > 5 && <span className="font-mono text-[11px] text-neutral-600">+{swatches.length - 5}</span>}
      </div>}
    </div>
  </Link>;
}
