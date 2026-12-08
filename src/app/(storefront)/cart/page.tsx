"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CartLines } from "@/components/storefront/cart-lines";
import { ShippingProgress } from "@/components/storefront/shipping-progress";
import { OrderSummary } from "@/components/storefront/order-summary";
import { cartSubtotal, useCart } from "@/store/cart.store";

export default function CartPage() {
  const items = useCart((state) => state.items);
  const subtotal = cartSubtotal(items);
  return <section className="shell py-10 sm:py-15"><p className="eyebrow text-neutral-600">_BAG</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Your cart</h1>
    <div className="mt-7 grid gap-8 lg:grid-cols-[1.4fr_1fr]"><div><ShippingProgress subtotal={subtotal} />{items.length ? <div className="mt-4"><CartLines /></div> : <p className="my-6 text-neutral-700">Your cart is empty. <Link className="underline" href="/#collection">Shop developer tees.</Link></p>}</div>
      <OrderSummary subtotal={subtotal}>{items.length > 0 && <Button asChild size="lg" className="w-full"><Link href="/checkout">Continue to checkout</Link></Button>}</OrderSummary>
    </div>
  </section>;
}
