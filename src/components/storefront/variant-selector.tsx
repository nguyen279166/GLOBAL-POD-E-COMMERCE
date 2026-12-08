"use client";

import { useRef, useState, type ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { ChevronLeft, ChevronRight, Ruler, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage } from "./product-image";
import { formatCents, MAX_CART_LINES, MAX_QUANTITY } from "@/lib/pricing";
import { mockupVariantId } from "@/lib/product-mockups";
import { useCart } from "@/store/cart.store";

export type DisplayVariant = { id: string; size: string; color: string; colorHex: string; priceCents: number; inStock: boolean; providerVariantId: number };
export type SizeRow = { size: string; width: number; length: number };
const order = ["S", "M", "L", "XL", "2XL", "3XL"];

export function VariantSelector({ slug, title, editorial, images, variants, chart, children }: { slug: string; title: string; editorial?: { name: string; type: string; intro: string }; images: string[]; variants: DisplayVariant[]; chart: SizeRow[]; children: ReactNode }) {
  const coverVariantId = mockupVariantId(images[0] ?? "");
  const coverColor = variants.find(({ providerVariantId }) => String(providerVariantId) === coverVariantId)?.color;
  const initial = variants.find((variant) => variant.inStock && variant.color === coverColor) ?? variants.find((variant) => variant.inStock) ?? variants[0];
  const [color, setColor] = useState(initial?.color ?? "");
  const [size, setSize] = useState(initial?.size ?? "");
  const [photoIndex, setPhotoIndex] = useState<number>();
  const dialog = useRef<HTMLDialogElement>(null);
  const add = useCart((state) => state.addItem);
  const colors = [...new Map(variants.map(({ color, colorHex }) => [color, colorHex])).entries()];
  const sizes = [...new Set(variants.map(({ size }) => size))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const selected = variants.find((variant) => variant.color === color && variant.size === size);
  const imageForColor = (value: string) => {
    const ids = new Set(variants.filter((variant) => variant.color === value).map(({ providerVariantId }) => String(providerVariantId)));
    return images.find((image) => image.endsWith(`-${value.toLowerCase()}.svg`) || ids.has(mockupVariantId(image) ?? "")) ?? images[0] ?? "";
  };
  const activeImage = photoIndex === undefined ? imageForColor(color) : images[photoIndex];
  const currentIndex = Math.max(0, images.indexOf(activeImage));
  function stepPhoto(delta: number) {
    if (images.length < 2) return;
    setPhotoIndex((currentIndex + delta + images.length) % images.length);
  }
  function addSelected() {
    if (!selected?.inStock) return;
    const { items } = useCart.getState();
    const line = items.find((item) => item.variantId === selected.id);
    if (line && line.quantity >= MAX_QUANTITY) return void toast.error(`Limit: ${MAX_QUANTITY} of each variant.`);
    if (!line && items.length >= MAX_CART_LINES) return void toast.error(`Your cart can hold up to ${MAX_CART_LINES} different variants.`);
    add({ variantId: selected.id, slug, title: editorial?.name ?? title, image: imageForColor(color), size, color, priceCents: selected.priceCents, quantity: 1 });
  }
  return <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14">
    <section aria-label="Product gallery" className="min-w-0">
      <div className="group relative">
        <ProductImage src={activeImage} alt={`${editorial?.name ?? title} mockup`} sizes="(min-width: 1280px) 630px, (min-width: 1024px) 52vw, 95vw" priority />
        {images.length > 1 && <>
          <button
            type="button"
            aria-label="Previous product image"
            onClick={() => stepPhoto(-1)}
            className="absolute left-3 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center border border-neutral-200 bg-white/90 text-neutral-950 shadow-xs backdrop-blur-xs transition-all hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next product image"
            onClick={() => stepPhoto(1)}
            className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center border border-neutral-200 bg-white/90 text-neutral-950 shadow-xs backdrop-blur-xs transition-all hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
          <span className="pointer-events-none absolute right-3 bottom-3 bg-neutral-950/80 px-2.5 py-1 font-mono text-[11px] tracking-wider text-white">
            {String(currentIndex + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
          </span>
        </>}
      </div>
      {images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto p-1 pb-2">{images.map((image, index) => <button type="button" key={image} aria-label={`Show product image ${index + 1}`} aria-pressed={image === activeImage} onClick={() => setPhotoIndex(index)} className={`shrink-0 border p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 ${image === activeImage ? "border-black" : "border-transparent hover:border-neutral-300"}`}><ProductImage src={image} alt="" sizes="72px" className="w-14 sm:w-17" /></button>)}</div>}
    </section>
    <div className="min-w-0 lg:py-2"><p className="eyebrow text-neutral-600">DROP 001 / THE DEV COLLECTION</p><h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">{editorial?.name ?? title}</h1>
      {editorial && <p className="mt-1 text-sm text-neutral-600">{editorial.type}</p>}
      <p className="mt-4 text-xl font-semibold tabular-nums" aria-live="polite">{selected ? formatCents(selected.priceCents) : "Unavailable"}</p>
      {editorial && <p className="mt-2 leading-relaxed text-neutral-700">{editorial.intro}</p>}
      <div className="mt-5 space-y-4 border-t border-neutral-200 pt-4">
        <fieldset><legend className="mb-3 text-sm font-semibold">Color: {color || "—"}</legend><div className="flex flex-wrap gap-3">{colors.map(([name, hex]) => <button key={name} type="button" title={name} aria-label={name} aria-pressed={name === color} style={{ backgroundColor: hex }} className={`size-9 rounded-full border border-neutral-300 ${name === color ? "ring-2 ring-black ring-offset-2" : ""}`} onClick={() => { setColor(name); setPhotoIndex(undefined); const available = variants.filter((variant) => variant.color === name && variant.inStock); if (!available.some((variant) => variant.size === size)) setSize(available[0]?.size ?? size); }} />)}</div></fieldset>
        <fieldset><legend className="sr-only">Size</legend><div className="mb-2 flex items-center justify-between gap-2 text-sm"><span className="font-semibold">Size: {size || "—"}</span>{chart.length > 0 && <button type="button" className="inline-flex items-center gap-1 underline" onClick={() => dialog.current?.showModal()}><Ruler size={15} /> Size chart</button>}</div>
          <div className="flex flex-wrap gap-2">{sizes.map((name) => <Button key={name} type="button" variant={name === size ? "default" : "outline"} aria-pressed={name === size} disabled={!variants.some((variant) => variant.color === color && variant.size === name && variant.inStock)} onClick={() => setSize(name)}>{name}</Button>)}</div>
        </fieldset>
      </div>
      <Button size="lg" className="mt-5 h-12 w-full" disabled={!selected?.inStock} onClick={addSelected}><ShoppingBag aria-hidden="true" /> {selected?.inStock ? "Add to cart" : "Out of stock"}</Button>
      <p className="mt-2 text-xs text-neutral-600">Printed to order · 30-day quality guarantee</p>
      {children}
    </div>
    <dialog ref={dialog} aria-labelledby="size-title" className="m-auto w-[min(92vw,30rem)] border bg-white p-6 text-neutral-950 backdrop:bg-black/60"><div className="flex items-center justify-between"><h2 id="size-title" className="text-xl font-bold">Size chart</h2><Button type="button" variant="ghost" size="icon" aria-label="Close size chart" onClick={() => dialog.current?.close()}><X /></Button></div><p className="mb-3 text-sm text-neutral-600">Lay a similar garment flat and compare the measurements below.</p><table className="w-full text-left text-sm"><thead className="border-b"><tr><th scope="col">Size</th><th scope="col">Width (in)</th><th scope="col">Length (in)</th></tr></thead><tbody>{chart.map((row) => <tr className="border-b" key={row.size}><th className="py-2" scope="row">{row.size}</th><td>{row.width}</td><td>{row.length}</td></tr>)}</tbody></table></dialog>
  </div>;
}
