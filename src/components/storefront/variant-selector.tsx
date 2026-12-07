"use client";

import { useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { Ruler, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage } from "./product-image";
import { formatCents, MAX_CART_LINES, MAX_QUANTITY } from "@/lib/pricing";
import { useCart } from "@/store/cart.store";

export type DisplayVariant = { id: string; size: string; color: string; colorHex: string; priceCents: number; inStock: boolean; providerVariantId: number };
export type SizeRow = { size: string; width: number; length: number };
const order = ["S", "M", "L", "XL", "2XL", "3XL"];
const mockupVariantId = (image: string) => image.match(/^https:\/\/images(?:-api)?\.printify\.com\/mockup\/[^/]+\/(\d+)\//)?.[1];

export function VariantSelector({ slug, title, description, images, variants, chart }: { slug: string; title: string; description: string; images: string[]; variants: DisplayVariant[]; chart: SizeRow[] }) {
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
  function addSelected() {
    if (!selected?.inStock) return;
    const { items } = useCart.getState();
    const line = items.find((item) => item.variantId === selected.id);
    if (line && line.quantity >= MAX_QUANTITY) return void toast.error(`Limit: ${MAX_QUANTITY} of each variant.`);
    if (!line && items.length >= MAX_CART_LINES) return void toast.error(`Your cart can hold up to ${MAX_CART_LINES} different variants.`);
    add({ variantId: selected.id, slug, title, image: imageForColor(color), size, color, priceCents: selected.priceCents, quantity: 1 });
  }
  return <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
    <section aria-label="Product gallery"><ProductImage src={activeImage} alt={`${title} mockup`} sizes="(max-width: 1024px) 100vw, 55vw" priority />
      <div className="mt-3 flex flex-wrap gap-2">{images.map((image, index) => <button type="button" key={image} aria-label={`Show product image ${index + 1}`} aria-pressed={image === activeImage} onClick={() => setPhotoIndex(index)} className={`border-2 p-0.5 ${image === activeImage ? "border-black" : "border-transparent"}`}><ProductImage src={image} alt="" sizes="72px" className="w-16 sm:w-18" /></button>)}</div>
    </section>
    <div className="lg:py-3"><p className="eyebrow text-neutral-600">THE DEV COLLECTION / 001</p><h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 text-2xl font-semibold" aria-live="polite">{selected ? formatCents(selected.priceCents) : "Unavailable"}</p><p className="mt-4 leading-relaxed whitespace-pre-line text-neutral-700">{description}</p>
      <div className="mt-8 space-y-5 border-y py-6">
        <fieldset><legend className="mb-3 text-sm font-semibold">Color: {color || "—"}</legend><div className="flex gap-3">{colors.map(([name, hex]) => <button key={name} type="button" title={name} aria-label={name} aria-pressed={name === color} style={{ backgroundColor: hex }} className={`size-9 rounded-full border border-neutral-300 ${name === color ? "ring-2 ring-black ring-offset-2" : ""}`} onClick={() => { setColor(name); setPhotoIndex(undefined); const available = variants.filter((variant) => variant.color === name && variant.inStock); if (!available.some((variant) => variant.size === size)) setSize(available[0]?.size ?? size); }} />)}</div></fieldset>
        <fieldset><legend className="sr-only">Size</legend><div className="mb-2 flex items-center justify-between gap-2 text-sm"><span className="font-semibold">Size: {size || "—"}</span>{chart.length > 0 && <button type="button" className="inline-flex items-center gap-1 underline" onClick={() => dialog.current?.showModal()}><Ruler size={15} /> Size chart</button>}</div>
          <div className="flex flex-wrap gap-2">{sizes.map((name) => <Button key={name} type="button" variant={name === size ? "default" : "outline"} aria-pressed={name === size} disabled={!variants.some((variant) => variant.color === color && variant.size === name && variant.inStock)} onClick={() => setSize(name)}>{name}</Button>)}</div>
        </fieldset>
      </div>
      <Button size="lg" className="mt-6 w-full" disabled={!selected?.inStock} onClick={addSelected}><ShoppingBag aria-hidden="true" /> {selected?.inStock ? "Add to cart" : "Out of stock"}</Button>
      <p className="mt-3 text-sm text-neutral-600">Printed to order · 30-day quality guarantee</p>
    </div>
    <dialog ref={dialog} aria-labelledby="size-title" className="m-auto w-[min(92vw,30rem)] border bg-white p-6 text-neutral-950 backdrop:bg-black/60"><div className="flex items-center justify-between"><h2 id="size-title" className="text-xl font-bold">Size chart</h2><Button type="button" variant="ghost" size="icon" aria-label="Close size chart" onClick={() => dialog.current?.close()}><X /></Button></div><p className="mb-3 text-sm text-neutral-600">Lay a tee flat and compare the measurements below.</p><table className="w-full text-left text-sm"><thead className="border-b"><tr><th scope="col">Size</th><th scope="col">Width (in)</th><th scope="col">Length (in)</th></tr></thead><tbody>{chart.map((row) => <tr className="border-b" key={row.size}><th className="py-2" scope="row">{row.size}</th><td>{row.width}</td><td>{row.length}</td></tr>)}</tbody></table></dialog>
  </div>;
}
