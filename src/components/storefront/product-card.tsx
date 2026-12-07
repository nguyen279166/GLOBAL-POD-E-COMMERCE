import Image from "next/image";
import Link from "next/link";
import { formatCents } from "@/lib/pricing";

export function ProductCard({ slug, title, image, price, label }: { slug: string; title: string; image?: string; price: number; label: string }) {
  return <Link href={`/products/${slug}`} className="group block focus-visible:outline-2 focus-visible:outline-offset-4">
    <div data-collection-image className="relative aspect-[4/5] overflow-hidden bg-[#f3f2ee]">
      {image && <Image src={image} alt="" fill sizes="(min-width: 1280px) 379px, (min-width: 1024px) 30vw, (min-width: 640px) 46vw, calc(100vw - 2rem)" className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]" />}
    </div>
    <div className="mt-3">
      <h3 className="font-semibold tracking-tight text-neutral-950 underline-offset-4 group-hover:underline">{title}</h3>
      <p className="mt-0.5 text-sm text-neutral-600">{label}</p>
      <p className="mt-1.5 text-sm font-medium tabular-nums text-neutral-950"><span className="font-normal text-neutral-600">From</span>{" "}{formatCents(price)}</p>
    </div>
  </Link>;
}
