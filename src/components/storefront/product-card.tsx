import Image from "next/image";
import Link from "next/link";
import { formatCents } from "@/lib/pricing";

export function ProductCard({ slug, title, image, price, material }: { slug: string; title: string; image: string; price: number; material: string }) {
  return <Link href={`/products/${slug}`} className="group block">
    <div data-collection-image className="relative aspect-[4/5] overflow-hidden rounded-[0.375rem] bg-[#EFEEE9]">
      {image && <Image src={image} alt={`${title} mockup`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" />}
    </div>
    <div className="mt-5 flex items-start justify-between gap-4">
      <div>
        <h3 className="text-lg font-semibold tracking-tight text-neutral-950 underline-offset-4 group-hover:underline">{title}</h3>
        <p className="mt-1 text-sm text-neutral-600">{material}</p>
      </div>
      <p className="shrink-0 text-lg font-semibold tabular-nums text-neutral-950"><span className="mr-1 text-xs font-normal text-neutral-600">From</span>{formatCents(price)}</p>
    </div>
  </Link>;
}
