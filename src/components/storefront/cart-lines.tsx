"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart } from "@/store/cart.store";
import { formatCents, MAX_QUANTITY } from "@/lib/pricing";
import { ProductImage } from "./product-image";
import { Button } from "@/components/ui/button";

export function CartLines() {
  const { items, removeItem, updateQuantity } = useCart();
  return <ul className="divide-y">{items.map((item) => <li key={item.variantId} className="flex gap-3 py-4 sm:gap-4">
    <Link href={`/products/${item.slug}`} aria-label={`View ${item.title}`} className="shrink-0"><ProductImage src={item.image} alt="" sizes="88px" className="w-16 sm:w-22" /></Link>
    <div className="min-w-0 flex-1">
      <Link href={`/products/${item.slug}`} className="font-bold hover:underline">{item.title}</Link>
      <p className="text-sm text-neutral-600">{item.color} / {item.size}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div role="group" aria-label={`Quantity for ${item.title}, ${item.color}, ${item.size}`} className="inline-flex items-center border">
          <Button type="button" variant="ghost" size="icon" aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => updateQuantity(item.variantId, item.quantity - 1)}><Minus /></Button>
          <output className="w-6 text-center text-sm tabular-nums">{item.quantity}</output>
          <Button type="button" variant="ghost" size="icon" aria-label="Increase quantity" disabled={item.quantity >= MAX_QUANTITY} onClick={() => updateQuantity(item.variantId, item.quantity + 1)}><Plus /></Button>
        </div>
        <Button variant="ghost" size="icon" aria-label={`Remove ${item.title}, ${item.color}, ${item.size}`} onClick={() => removeItem(item.variantId)}><Trash2 /></Button>
      </div>
    </div>
    <span className="shrink-0 text-sm font-semibold">{formatCents(item.priceCents * item.quantity)}</span>
  </li>)}</ul>;
}
